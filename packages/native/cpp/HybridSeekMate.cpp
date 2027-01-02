#include "HybridSeekMate.hpp"
#include "SessionManager.hpp"
#include <cmath>
#include <type_traits>

namespace margelo::nitro::seekmate {

static SessionManager sessions;

static Author author(const core::Author& a) {
  return Author(a.uid, std::string(a.name));
}

static Category category(const core::Category& c) {
  return Category(std::string(c.name), std::string(c.slug));
}

static PageData convert(const core::Page& page) {
  PageData result;
  if (page.viewer.guest) result.viewerId = null;
  else if (page.viewer.user_id) result.viewerId = double(page.viewer.user_id);
  result.pagination = Pagination(page.current, page.total, page.current < page.total,
                                 page.has_prev, page.page_size);
  result.categories.reserve(page.categories.size());
  for (const auto& c : page.categories) result.categories.push_back(category(c));
  result.posts.reserve(page.posts.size());
  for (const auto& p : page.posts) {
    result.posts.emplace_back(p.id, std::string(p.title), author(p.author), p.views,
                              p.comments, p.pinned, p.locked, p.award, false, false,
                              author(p.last_commenter), p.last_time, category(p.category));
  }
  return result;
}

HybridSeekMate::HybridSeekMate() : HybridObject(TAG), call(std::make_shared<AndroidCall>()) {}

template <typename T, typename Run>
static std::shared_ptr<Promise<T>> request(std::shared_ptr<AndroidCall> call, Run run,
                                           bool account = false) {
  const auto epoch = sessions.capture(account);
  return Promise<T>::async([call, run, epoch] {
    SessionManager::Registration registration(sessions, epoch, *call);
    core::Identity viewer{};
    try {
      if constexpr (std::is_void_v<T>) {
        call->post(run());
        call->checkCancelled();
        sessions.accept(epoch, viewer);
      } else {
        auto result = run(*call, viewer);
        call->checkCancelled();
        sessions.accept(epoch, viewer);
        return result;
      }
    } catch (const RequestError& error) {
      call->checkCancelled();
      if (error.review) sessions.recheck(epoch);
      throw;
    }
  });
}

static PageData list(const AndroidCall& call, const rust::String& url, core::Identity& viewer) {
  auto data = core::finish(call.readPage(std::string(url), false));
  viewer = data.viewer;
  return convert(data);
}

std::shared_ptr<Promise<PageData>> HybridSeekMate::getPosts(
    double page, const std::string& sort, const std::string& category) {
  return request<PageData>(call, [page, sort, category](auto& task, auto& viewer) {
    return list(task, core::posts_url(page, sort, category), viewer);
  });
}

std::shared_ptr<Promise<PageData>> HybridSeekMate::searchPosts(const std::string& keyword, double page) {
  return request<PageData>(call, [keyword, page](auto& task, auto& viewer) {
    return list(task, core::search_url(keyword, page), viewer);
  });
}

static Interactions reactions(const core::Reactions& r, double favorites = 0, bool collected = false) {
  return Interactions(r.upvotes, r.upvoted, r.downvotes, r.downvoted, r.likes, r.liked,
                      favorites, collected);
}

std::shared_ptr<Promise<PostPageData>> HybridSeekMate::getPost(double id, double page) {
  return request<PostPageData>(call, [id, page](auto& task, auto& viewer) {
    auto url = core::post_url(id, page);
    auto p = core::finish_post(task.readPage(std::string(url), true), id, page);
    viewer = p.viewer;
    PostPageData result;
    if (viewer.guest) result.viewerId = null;
    else if (viewer.user_id) result.viewerId = double(viewer.user_id);
    result.id = p.id;
    result.title = std::string(p.title);
    result.author = author(p.author);
    result.category = category(p.category);
    if (p.comment_id) result.commentId = p.comment_id;
    result.contentMarkdown = std::string(p.markdown);
    result.createdAt = p.created;
    if (p.has_edit) result.updatedAt = p.edited;
    result.interactions = reactions(p.reactions, p.favorites, p.collected);
    result.pagination = Pagination(p.current, p.total, p.current < p.total, p.current > 1, p.page_size);
    result.comments.reserve(p.comments.size());
    for (const auto& c : p.comments) {
      result.comments.emplace_back(c.id, c.floor, author(c.author), std::string(c.markdown), c.created,
                                   c.hot, c.pinned, c.blocked, c.is_op, reactions(c.reactions));
    }
    return result;
  });
}

std::shared_ptr<Promise<User>> HybridSeekMate::getUser(double uid) {
  return request<User>(call, [uid](auto& task, auto&) {
    auto data = task.json(core::user_url(uid));
    auto u = core::user(*data, uid);
    std::optional<double> favorites;
    if (u.has_favorites) favorites = u.favorites;
    return User(u.uid, std::string(u.name), u.rank, u.created_at, u.coin, u.stardust,
                u.posts, u.comments, favorites, u.following, u.followers);
  });
}

std::shared_ptr<Promise<std::vector<Category>>> HybridSeekMate::getCategories() {
  return request<std::vector<Category>>(call, [](auto& task, auto&) {
    std::vector<Category> result;
    for (const auto& item : core::categories(*task.json(core::categories_url()))) {
      result.push_back(category(item));
    }
    return result;
  });
}

std::shared_ptr<Promise<NotificationCount>> HybridSeekMate::getUnreadCount() {
  return request<NotificationCount>(call, [](auto& task, auto&) {
    auto data = task.json(core::unread_url(), AndroidCall::Access::Account);
    return NotificationCount(data->unread());
  }, true);
}

std::shared_ptr<Promise<HybridSeekMate::AttendanceResult>> HybridSeekMate::getAttendance() {
  return request<AttendanceResult>(call, [](auto& task, auto& viewer) -> AttendanceResult {
    auto data = task.json(core::attendance_url(), AndroidCall::Access::Attendance);
    auto record = core::attendance(*data);
    if (!record.member_id) return null;
    viewer.user_id = record.member_id;
    return Attendance(record.coins);
  }, true);
}

std::shared_ptr<Promise<void>> HybridSeekMate::checkIn(bool random) {
  return request<void>(call, [random] { return core::check_in(random); }, true);
}

std::shared_ptr<Promise<void>> HybridSeekMate::setCollection(double id, const std::string& action) {
  return request<void>(call, [id, action] { return core::set_collection(id, action); }, true);
}

std::shared_ptr<Promise<void>> HybridSeekMate::upvote(double id) {
  return request<void>(call, [id] { return core::upvote(id); }, true);
}

std::shared_ptr<Promise<void>> HybridSeekMate::appreciate(double id) {
  return request<void>(call, [id] { return core::appreciate(id); }, true);
}

std::shared_ptr<Promise<void>> HybridSeekMate::blockMember(const std::string& name) {
  return request<void>(call, [name] { return core::block_member(name); }, true);
}

std::shared_ptr<Promise<void>> HybridSeekMate::createComment(double id, const std::string& content) {
  return request<void>(call, [id, content] { return core::create_comment(id, content); }, true);
}

std::shared_ptr<Promise<void>> HybridSeekMate::createPost(
    const std::string& title, const std::string& content, const std::string& category, double rank) {
  return request<void>(call, [title, content, category, rank] {
    return core::create_post(title, content, category, rank);
  }, true);
}

void HybridSeekMate::cancel() { call->cancel(); }

NativeSession HybridSeekMate::session() { return sessions.current(); }

std::shared_ptr<Promise<NativeSession>> HybridSeekMate::verifySession(std::optional<double> expected) {
  if (expected && !(*expected > 0 && *expected <= UINT32_MAX && std::trunc(*expected) == *expected)) {
    throw std::invalid_argument("Invalid expected user ID");
  }
  return sessions.verify(call, expected);
}

std::shared_ptr<Promise<void>> HybridSeekMate::signOut() {
  return sessions.signOut(call);
}

} // namespace margelo::nitro::seekmate
