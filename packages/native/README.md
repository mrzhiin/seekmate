# @seekmate/native

SeekMate's private **Android** client for NodeSeek. Import it from the React Native app to browse posts, manage the signed-in session, and submit changes. It has no iOS or web fallback.

Reads and writes go directly to `https://www.nodeseek.com` over HTTPS. The client shares cookies with the sign-in WebView. You don't need to pass cookies, URLs, CSRF headers, or a user ID to authenticate requests. JavaScript receives typed results, not raw responses.

## Quick start

The app already depends on `@seekmate/native` through `workspace:*`. Use an Android build that includes the native module. For a fresh checkout, see [Build and test](#build-and-test).

```ts
import { getPost, getPosts } from "@seekmate/native";

async function loadLatestPost(signal?: AbortSignal) {
  const page = await getPosts({ currentPage: 1 }, signal);
  const latest = page.posts.find((post) => !post.isPinned);
  if (!latest) return null;

  return getPost(latest.id, 1, signal);
}
```

In SeekMate screens, prefer the existing [React Query hooks](../../hooks/services) for pagination, caching, and refresh. When writing a query function, pass React Query's `signal` to the native method and include the user ID in account-specific query keys.

## Read data

Each method returns a promise and takes an optional `AbortSignal` as its last argument. Pages start at **1**. IDs must be positive integers.

| Method | Resolves to | Usage |
| --- | --- | --- |
| `getPosts(params, signal?)` | `PageData` | Set `currentPage`. For the home feed, `sortBy` defaults to `"postTime"` and also accepts `"replyTime"`. Set `category` to a category slug to browse that category; sorting is ignored. |
| `searchPosts(keyword, page, signal?)` | `PageData` | Pass a nonempty keyword without URL encoding. |
| `getPost(postId, page, signal?)` | `PostPageData` | Request page 1 for the original post. Later pages may contain only replies. |
| `getCategories(signal?)` | `Category[]` | Use `slug` for requests and `nameZh` for display. |
| `getUser(uid, signal?)` | `User` | Timestamps are in milliseconds. For batch lookups, use the app's [rate-limited user hook](../../hooks/services/useUserQuery.tsx). |
| `getUnreadCount(signal?)` | `NotificationCount` | Requires sign-in. Read `unreadCount` from the result. |
| `getAttendance(signal?)` | `Attendance \| null` | Requires sign-in. `{ coins }` means the user has checked in. Only `null` means they have not. A failed request rejects. |

Use `page.pagination.hasNext` to decide whether to load another page. `totalPages` is the highest page number visible in the site's pagination links, not necessarily the final page.

`viewerId` describes the identity reported by that page: a number for a member, `null` for a guest, or `undefined` if unknown. Use the [session API](#session-and-sign-in) to decide whether to enable account actions.

## Submit changes

All writes require an authenticated session and return `Promise<void>`. A resolved promise means the server returned HTTP 2xx and `success: true`. It does not contain the updated object or a new post ID. Refresh the affected query after success.

| Method | Usage |
| --- | --- |
| `checkIn(random, signal?)` | Pass `false` for a fixed reward or `true` for a random reward. A concurrent check-in in the same session rejects with `AbortError`. |
| `setCollection(postId, action, signal?)` | Pass `"add"` to save a post or `"remove"` to remove it from the collection. |
| `upvote(commentId, signal?)` | Upvote the original post or a reply with the thumbs-up button. |
| `appreciate(commentId, signal?)` | Give appreciation with the drumstick button. This is separate from an upvote. |
| `blockMember(name, signal?)` | Pass the member's username, not their numeric ID. |
| `createComment({ postId, content }, signal?)` | Submit a Markdown reply. Leading and trailing whitespace is trimmed. |
| `createPost({ title, content, category, rank }, signal?)` | Pass Markdown content and a category slug. Use `0` for public, `1`–`6` for a minimum reader level, or `255` for private. |

**Use the right ID.** For a `PostPageData` result named `post`, use `post.id` for collections and replies, `post.commentId` for reactions to the original post, and `reply.id` for reactions to a reply. If `post.commentId` is missing, load page 1 instead of substituting `post.id`.

### Example: save or remove a post

Capture the app's session signal before the first asynchronous step. Check it again before updating the UI or cache. The example below is a press handler, not a request to run during render.

```ts
import { setCollection, type PostPageData } from "@seekmate/native";
import { getSessionSignal } from "@/lib/auth/session";
import { isCancelledWrite, showWriteError } from "@/lib/toast/write";

async function toggleCollection(post: PostPageData, refresh: () => void) {
  const signal = getSessionSignal();
  const action = post.interactions.isFavorited ? "remove" : "add";
  try {
    await setCollection(post.id, action, signal);
  } catch (error) {
    if (!isCancelledWrite(error, signal)) {
      showWriteError(error, "Could not confirm the change. Refresh before retrying.");
    }
    return;
  }
  if (!signal.aborted) refresh();
}
```

Disable the action while it is pending. Do not automatically retry writes, including through a mutation library. The native client does not follow POST redirects or replay a write after verification.

## Handle cancellation and errors

Aborting a signal cancels the underlying OkHttp call. The 30-second network timeout includes reading the response body. Ignore stale completions after a session change, even if the same user signs in again.

Check `error.name` for cancellation. Some write errors also expose `error.code`; these codes are not a complete list of server failures. Do not parse `error.message` in screen code.

| Signal or error | What to do |
| --- | --- |
| `signal.aborted` or `name === "AbortError"` | Skip stale UI updates, notifications, and cache rollbacks. |
| `TIMEOUT` or `NETWORK` | Refresh before retrying. The server may already have applied the change. The same applies if a request was cancelled after sending. |
| `VERIFICATION` | Ask the user to complete the site challenge in the app's WebView, then let them retry manually. |
| `UPVOTE_SELF` or `UPVOTE_QUOTA` | Explain the self-upvote or 24-hour quota restriction. The client infers these codes from recognized server messages; they are not official NodeSeek status codes. |
| `UPVOTE_AUTH` | Check the current session. Do not assume a single failed request means the user signed out. |
| Other errors | Show a fallback message. Keep drafts intact and refresh before resubmitting. |

For automatic check-in, call `checkIn` only when `getAttendance` resolves to `null`. Do not treat a failed lookup as permission to submit. See [AutoCheckIn](../../state/autoCheckIn.tsx).

## Session and sign-in

In the app, [SessionProvider](../../state/session/index.tsx) handles startup and cache ownership. Use [`useSession()` or `useUserId()`](../../hooks/useSession.ts) in React components. Use the [app's session helpers](../../lib/auth/session.ts) for sign-in, sign-out, and task cancellation. These helpers are not exports of `@seekmate/native`.

For code that integrates directly with the package:

| Method | Behavior |
| --- | --- |
| `getSession()` | Reads the latest committed `Session` synchronously without a network request. The snapshot is stable while its public fields are unchanged. |
| `onSessionChange(listener)` | Subscribes to committed snapshot changes and returns an unsubscribe function. It does not observe every WebView cookie change. |
| `verifySession(expectedUserId?)` | Returns `Promise<Session>`. Checks the current WebView cookies against the site root without caching or following redirects. An optional positive user ID is for comparison only. |
| `signOut()` | Returns `Promise<void>`. Cancels native requests and clears local WebView cookies. It does not call a server logout endpoint. |

Use the **result of `verifySession()`**, not a previous snapshot, to confirm sign-in. Explicit verification invalidates earlier requests, so do not call it before every API request.

| `session.status` | Meaning and next step |
| --- | --- |
| `authenticated` | The server confirmed `session.userId`. Use only that account's data. |
| `guest` | The server explicitly reported a guest. Allow public browsing and disable account actions. |
| `mismatch` | `session.userId` is the actual server user, not the expected one. Requests are blocked. Isolate the previous account's data and ask the user before accepting the new account with `verifySession()` or signing out. |
| `unknown` | Identity is unconfirmed. A failed verification can return `unknown` while `getSession()` retains a previously confirmed identity. If `cleanupFailed` is true, retry sign-out before allowing sign-in or requests. |

**Sign-out clears cookies for every site in the app's default WebView `CookieManager`, not just NodeSeek.** Use `signOutUserSession()` in SeekMate so the app also stops its own tasks and clears private caches. Do not run a second cookie cleanup in parallel.

## Build and test

Use the host app's Android SDK, NDK, CMake, and JDK. Install rustup and make sure Gradle can find `cargo-ndk` on `PATH`. The [Rust toolchain file](rust/rust-toolchain.toml) pins the compiler and Android targets.

From the repository root:

```sh
pnpm install
cargo install cargo-ndk --version 4.1.2 --locked
pnpm prebuild:android
pnpm build:android:debug
```

Install the debug APK from `android/app/build/outputs/apk/debug/` and start Metro with `pnpm start`. Rebuild and reinstall the app after native changes. Reloading Metro alone does not update the native module.

The generated bindings are checked in. After changing [`src/SeekMate.nitro.ts`](src/SeekMate.nitro.ts), run `pnpm --filter @seekmate/native run generate` before rebuilding.

```sh
pnpm --filter @seekmate/native run check
pnpm check:android
pnpm test
cd packages/native/rust
cargo test --workspace --locked
```

See the [public TypeScript exports](src/index.ts) for exact method signatures and result types.
