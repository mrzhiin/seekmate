#pragma once

#include "HybridSeekMateSpec.hpp"

namespace margelo::nitro::seekmate {

class HybridSeekMate final : public HybridSeekMateSpec {
 public:
  HybridSeekMate();
  std::shared_ptr<Promise<PageData>> getPosts(double page, const std::string& sort,
                                              const std::string& category) override;
  std::shared_ptr<Promise<PageData>> searchPosts(const std::string& keyword, double page) override;
  std::shared_ptr<Promise<PostPageData>> getPost(double postId, double page) override;
  std::shared_ptr<Promise<User>> getUser(double uid) override;
  std::shared_ptr<Promise<std::vector<Category>>> getCategories() override;
  std::shared_ptr<Promise<NotificationCount>> getUnreadCount() override;
  using AttendanceResult = std::variant<nitro::NullType, Attendance>;
  std::shared_ptr<Promise<AttendanceResult>> getAttendance() override;
  std::shared_ptr<Promise<void>> checkIn(bool random) override;
  std::shared_ptr<Promise<void>> setCollection(double postId, const std::string& action) override;
  std::shared_ptr<Promise<void>> upvote(double commentId) override;
  std::shared_ptr<Promise<void>> appreciate(double commentId) override;
  std::shared_ptr<Promise<void>> blockMember(const std::string& name) override;
  std::shared_ptr<Promise<void>> createComment(double postId, const std::string& content) override;
  std::shared_ptr<Promise<void>> createPost(const std::string& title, const std::string& content, const std::string& category, double rank) override;
  void cancel() override;
  NativeSession session() override;
  std::shared_ptr<Promise<NativeSession>> verifySession(std::optional<double> expected) override;
  std::shared_ptr<Promise<void>> signOut() override;

 private:
  std::shared_ptr<class AndroidCall> call;
};

} // namespace margelo::nitro::seekmate
