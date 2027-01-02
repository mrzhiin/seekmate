#pragma once

#include "AndroidCall.hpp"
#include "NativeSession.hpp"
#include <NitroModules/Promise.hpp>
#include <future>
#include <mutex>
#include <unordered_set>

namespace margelo::nitro::seekmate {

// Only the server can establish an identity. The caller's UID is never a fallback.
constexpr SessionStatus classify(core::Identity observed, std::optional<uint32_t> expected) {
  if (observed.guest) return SessionStatus::GUEST;
  if (!observed.user_id) return SessionStatus::UNKNOWN;
  if (expected && *expected != observed.user_id) return SessionStatus::MISMATCH;
  return SessionStatus::AUTHENTICATED;
}

static_assert(classify({}, 42) == SessionStatus::UNKNOWN);
static_assert(classify({true, 0}, 42) == SessionStatus::GUEST);
static_assert(classify({false, 42}, 88) == SessionStatus::MISMATCH);
static_assert(classify({false, 42}, 42) == SessionStatus::AUTHENTICATED);
static_assert(classify({false, 42}, std::nullopt) == SessionStatus::AUTHENTICATED);

// One manager per process, just like the default WebView CookieManager.
class SessionManager {
  enum class Phase { Ready, Verifying, Clearing, Failed };
  std::mutex mutex;
  uint64_t generation = 0;
  Phase phase = Phase::Ready;
  NativeSession state{0, SessionStatus::UNKNOWN, std::nullopt, false};
  std::unordered_set<AndroidCall*> active;
  std::shared_future<void> review;
  std::shared_ptr<Promise<void>> clearing;
  std::shared_ptr<Promise<NativeSession>> verification;
  std::optional<uint32_t> comparing;

  void check(uint64_t epoch) const {
    if (epoch != generation) throw std::runtime_error("Session changed");
  }

  void advance(Phase next) {
    state.generation = ++generation;
    phase = next;
    review = {};
    verification.reset();
    for (auto* task : active) task->cancel();
    active.clear();
  }

  NativeSession record(core::Identity observed, std::optional<uint32_t> expected = {}) {
    auto status = classify(observed, expected);
    NativeSession result(generation, status, std::nullopt, false);
    if (observed.user_id) result.userId = observed.user_id;
    // An inconclusive response must not replace a previously confirmed identity.
    if (status != SessionStatus::UNKNOWN) state = result;
    return result;
  }

  bool conflicts(core::Identity observed) const {
    return state.userId && (observed.guest || (observed.user_id && observed.user_id != *state.userId));
  }

  // Never hold the state lock during WebView operations.
  void clean(AndroidCall& call) {
    try {
      call.clearCookies();
    } catch (...) {
      std::shared_ptr<Promise<void>> pending;
      {
        std::lock_guard lock(mutex);
        phase = Phase::Failed;
        state = NativeSession(generation, SessionStatus::UNKNOWN, std::nullopt, true);
        pending = std::move(clearing);
      }
      if (pending) pending->reject(std::current_exception());
      throw;
    }
    std::unique_lock lock(mutex);
    phase = Phase::Ready;
    state = NativeSession(generation, SessionStatus::GUEST, std::nullopt, false);
    auto pending = std::move(clearing);
    lock.unlock();
    if (pending) pending->resolve();
  }

  void probe(uint64_t epoch) {
    AndroidCall call;
    Registration registration(*this, epoch, call);
    auto observed = call.verify();
    std::unique_lock lock(mutex);
    check(epoch);
    if (conflicts(observed)) {
      advance(Phase::Clearing);
      lock.unlock();
      clean(call);
      return;
    }
    if (observed.user_id && state.status == SessionStatus::GUEST) advance(Phase::Ready);
    record(observed);
  }

 public:
  struct Registration {
    SessionManager& owner;
    AndroidCall& call;
    Registration(SessionManager& owner, uint64_t epoch, AndroidCall& call) : owner(owner), call(call) {
      std::lock_guard lock(owner.mutex);
      owner.check(epoch);
      owner.active.insert(&call);
    }
    ~Registration() {
      std::lock_guard lock(owner.mutex);
      owner.active.erase(&call);
    }
  };

  NativeSession current() {
    std::lock_guard lock(mutex);
    return state;
  }

  uint64_t capture(bool account) {
    std::lock_guard lock(mutex);
    if (phase == Phase::Failed) throw std::runtime_error("Cookie cleanup failed; retry signOut");
    if (phase != Phase::Ready) throw std::runtime_error("Session not ready");
    if (state.status == SessionStatus::MISMATCH) throw std::runtime_error("Session user mismatch");
    if (account && state.status != SessionStatus::AUTHENTICATED) {
      throw std::runtime_error("Authentication required");
    }
    return generation;
  }

  // Explicit verification after WebView login must not join an older page-triggered review.
  std::shared_ptr<Promise<NativeSession>> verify(std::shared_ptr<AndroidCall> call,
                                                 std::optional<uint32_t> expected) {
    std::lock_guard lock(mutex);
    if (phase == Phase::Clearing || phase == Phase::Failed) {
      throw std::runtime_error("Finish cookie cleanup before verifying");
    }
    if (verification && comparing == expected) return verification;
    advance(Phase::Verifying);
    comparing = expected;
    verification = Promise<NativeSession>::async([this, call, expected, epoch = generation] {
      Registration registration(*this, epoch, *call);
      auto observed = call->verify();
      std::lock_guard lock(mutex);
      check(epoch);
      verification.reset();
      phase = Phase::Ready;
      return record(observed, expected);
    });
    return verification;
  }

  void accept(uint64_t epoch, core::Identity observed) {
    std::unique_lock lock(mutex);
    check(epoch);
    if (conflicts(observed) || (state.status == SessionStatus::GUEST && observed.user_id)) {
      lock.unlock();
      recheck(epoch);
      throw std::runtime_error("Page identity mismatch");
    }
    record(observed);
  }

  // The leader runs inline: a saturated Nitro pool must not wait for another queued worker.
  void recheck(uint64_t epoch) {
    std::unique_lock lock(mutex);
    check(epoch);
    if (review.valid()) {
      auto pending = review;
      lock.unlock();
      return pending.get();
    }
    std::promise<void> leader;
    review = leader.get_future().share();
    auto pending = review;
    lock.unlock();
    try {
      probe(epoch);
      leader.set_value();
    } catch (...) {
      leader.set_exception(std::current_exception());
    }
    lock.lock();
    if (epoch == generation) review = {};
    lock.unlock();
    pending.get();
  }

  std::shared_ptr<Promise<void>> signOut(std::shared_ptr<AndroidCall> call) {
    std::lock_guard lock(mutex);
    if (phase == Phase::Clearing) {
      if (!clearing) clearing = Promise<void>::create();
      return clearing;
    }
    advance(Phase::Clearing);
    return Promise<void>::async([this, call] { clean(*call); });
  }
};

} // namespace margelo::nitro::seekmate
