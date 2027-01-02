# @seekmate/native

Android 私有包。WebView 负责交互式登录，原生层通过同一个 CookieManager 验证身份并管理请求。Zustand、React Query 和登录页面由主 App 接入。

```ts
import { getPosts } from "@seekmate/native";

const page = await getPosts({ currentPage: 1, sortBy: "postTime" }, signal);
const category = page.categories[0];
if (category) {
	await getPosts({ currentPage: 2, category: category.slug }, signal);
}
```

- `currentPage` 从 1 开始。首页默认 `postTime`，也支持 `replyTime`；分类页不发送排序参数。站点固定为 `https://www.nodeseek.com`，不读取 App 环境变量。
- 返回 `PageData`，包含 `posts`、`categories`、`pagination` 和 `viewerId`。`viewerId` 为数字表示页面报告的用户，`null` 表示明确的游客，`undefined` 表示未知。分页会合并上下两个分页栏的链接，`totalPages` 是页面能确定的最大页码。
- 可选的 `AbortSignal` 取消对应的 OkHttp 请求。网络超时 30 秒，包含响应体读取。非成功状态、站点验证和解析失败会拒绝 Promise，不会返回原始 HTML。
- 逐跳按 URL 读写 WebView Cookie，只允许同源重定向。不会向 JS 暴露 Cookie 或原始响应。

## 读取接口

App 的 React Query 直接导入本包。以下接口最后一个可选参数均为 `AbortSignal`，返回 Promise。读取、写入与会话复核均使用上面的固定站点。

| 方法                                                              | 返回值                                                        |
| ----------------------------------------------------------------- | ------------------------------------------------------------- |
| `getPosts(params, signal)` / `searchPosts(keyword, page, signal)` | `PageData`，页码从 1 开始，关键词由 Rust 编码                 |
| `getPost(postId, page, signal)`                                   | `PostPageData`，正文取第 0 楼，其余为评论；后续页可缺少正文   |
| `getUser(uid, signal)`                                            | `User`，日期为毫秒时间戳；批量头像查询在 Hook 中限速          |
| `getCategories(signal)`                                           | `Category[]`                                                  |
| `getUnreadCount(signal)`                                          | `{ unreadCount: number }`，需要登录                           |
| `getAttendance(signal)`                                           | `{ coins: number }` 或 `null`，需要登录；失败不作为未签到处理 |

HTML 按块读取（最多 8 MiB，配置脚本 1 MiB），JSON 最多 1 MiB。响应正文、认证信息不跨 JSI。HTTP 401、认证类业务失败和身份冲突通过同代会话复核处理。主工程 `pnpm test` 包含本包的 TS 测试，解析样本和请求规则在 Rust workspace 测试中。

## 写入接口

仅允许已认证会话。以下方法均接受最后一个可选的 `AbortSignal`，返回 `Promise<void>`。App 传入 `getSessionSignal()`，完成后再检查信号决定是否刷新缓存、回滚或提示。

- `checkIn(random)`：固定或随机签到，空请求体。同代已有签到进行时拒绝第二次调用（`AbortError`）。
- `setCollection(postId, "add" | "remove")`、`upvote(commentId)`、`appreciate(commentId)`：主楼互动也传评论 ID，只有收藏传帖子 ID。
- `blockMember(name)`：按用户名屏蔽。
- `createComment({ postId, content })`、`createPost({ title, content, category, rank })`：原生层补充固定模式与每次生成的 16 位字母数字 CSRF 请求头。与原脚本一致，仍需真机验证站点是否接受。

POST 不跟随重定向，不自动重放。仅 HTTP 2xx 且 JSON 明确返回 `success: true` 时成功。超时（`TIMEOUT`）、断线（`NETWORK`）或发送后取消不能证明服务端未写入，先刷新核对。遇到站点验证（`VERIFICATION`）由用户在 WebView 完成，不自动续发。

## 会话接入

```ts
import {
	getSession,
	onSessionChange,
	signOut,
	verifySession,
} from "@seekmate/native";

// 同步读取，不发请求。冷启动尚未确认身份时为 unknown。
const current = getSession();

const unsubscribe = onSessionChange((session) => {
	if (session.status === "authenticated") {
		// 按 session.userId 切换用户和查询缓存。
	} else if (session.status === "mismatch") {
		// 当前 Cookie 属于 session.userId，不可继续使用原账号的缓存。
	} else if (session.status === "guest") {
		// 清理旧用户的 UI、查询缓存及持久化缓存。
	} else if (session.cleanupFailed) {
		// 禁用登录和用户请求，提示用户重试 signOut()。
	}
});

// 冷启动时向服务器确认身份，不需要持久化 UID。
const restored = await verifySession();

// 登录页直接使用现有 WebView，无需前置调用。可信页面发来登录完成信号后：
const verified = await verifySession();
if (verified.status === "authenticated") {
	// 登录完成，使用 verified.userId，不直接采信 WebView 消息中的 UID。
}

// 用户退出时：先停用发起请求的 WebView，等待原生清理完成。
await signOut();
// 订阅方卸载时：
unsubscribe();
```

- `getSession()` 同步读取 Native 最近提交的会话，不触发验证或通知。状态、UID 和清理失败标记不变时返回同一个只读对象；订阅回调收到的也是这个快照。业务层可直接用 `useSyncExternalStore(onSessionChange, getSession)` 订阅。
- `verifySession()` 由 Native 读取当前 WebView Cookie，独立请求站点根页，不用缓存、不接受重定向，从唯一的配置脚本提取服务器 UID。只有 `authenticated` 可认定登录成功；`guest` 只表示服务端明确报告游客。网络异常、站点验证或配置无效返回 `unknown`，不覆盖之前已确认的身份。
- `verifySession(expectedUserId)` 额外要求服务器 UID 与传入的正整数一致。无论是否已有会话，都由 Native 比较。不同则返回 `{ status: "mismatch", userId: 实际UID }`，不清 Cookie，暂停列表请求。确认切换账号并隔离旧缓存后，可重新调用无参验证接受当前身份；也可主动退出。
- 每轮显式验证都会隔离旧请求，包括同账号重登。并发且预期 UID 相同的验证共享一次网络请求；不同预期以最新调用为准。只在原生验证期间暂停普通请求，打开、关闭 WebView 不改变 Native 状态。
- `getPosts` 复用列表身份。出现账号冲突或 HTTP 401 时，同代并发请求共享复核；身份冲突的页面不会作为成功结果交给缓存。与显式验证不同，后台复核确认原账号已退出或账号不符时自动执行本地退出。旧代的结果不会提交给新会话。
- `onSessionChange` 返回取消订阅函数。包在原生操作结束后按最新会话快照通知订阅方，不轮询，也不会监听外部 WebView 的每次 Cookie 变化。首次恢复以 `verifySession` 的返回值为准。`unknown` 不等于退出。
- **`signOut()` 清空此 App 默认 WebView CookieManager 的全部站点 Cookie**，包括非 NodeSeek 的 Cookie；不调用服务器注销接口。重复退出合并，清理失败会拒绝 Promise 并阻止新登录和请求，直到重试成功。接入后不要再并行执行原有的 `NitroCookies.clearAll()`。原生层无法取消包外的 WebView 或旧 JS 网络请求，切换账号时需由调用方暂停它们。

## 构建准备

使用主工程的 Android SDK、NDK、CMake 和 JDK。另需 rustup、Rust 1.99.1 和可在 Gradle 的 PATH 中找到的 `cargo-ndk`。在 `packages/native/rust` 执行：

```sh
rustup toolchain install 1.99.1 --profile minimal
cargo install cargo-ndk --version 4.1.2 --locked
rustup target add aarch64-linux-android x86_64-linux-android armv7-linux-androideabi i686-linux-android
cargo test --workspace --locked
```

如果只编译部分 ABI，安装对应 Rust target 即可。CMake 按 `reactNativeArchitectures` 调用 Cargo，生成 `seekmate-bridge` 静态库及 `cxx` 头文件，不需要复制 `.so`。

## 主工程构建

1. 根工程通过 `workspace:*` 引用本包，复用 `react-native-nitro-modules@0.37.2`。业务层会话接入见 [ADR-0002](../../docs/adr/0002-android-native-session.md)。
2. 在仓库根运行 `pnpm install`，然后 `pnpm prebuild:android`、`pnpm run:android`。需要重新编译原生应用，不能只刷新 Metro。
3. Android 自动链接会加载 `SeekMateNativePackage`。当前读写链路仅支持 Android，不提供 iOS 或 Web 回退。

`nitrogen/generated` 已包含 Android 与共享 C++ 绑定。修改 `src/SeekMate.nitro.ts` 后，在包目录运行 `pnpm run generate` 和 `pnpm run check`。未接入 workspace 时，可先在包目录用 `pnpm install --ignore-workspace --lockfile=false` 安装开发依赖。
