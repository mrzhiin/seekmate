#pragma once

#include <atomic>
#include <fbjni/fbjni.h>
#include <fbjni/ByteBuffer.h>
#include "seekmate-bridge/src/lib.rs.h"

namespace margelo::nitro::seekmate {
namespace jni = facebook::jni;
namespace core = ::seekmate;

struct RequestError : std::runtime_error {
  bool review;
  RequestError(const std::string& message, bool review) : std::runtime_error(message), review(review) {}
};

class AndroidCall {
  std::atomic<bool> cancelled{false};
  jni::global_ref<jobject> transport;

 public:
  AndroidCall() {
    jni::ThreadScope scope;
    static const auto cls = jni::findClassStatic("com/margelo/nitro/seekmate/HttpCall");
    static const auto ctor = cls->getConstructor<jobject()>();
    transport = jni::make_global(cls->newObject(ctor));
  }

  ~AndroidCall() {
    jni::ThreadScope scope;
    transport.reset();
  }

  void checkCancelled() const {
    if (cancelled) throw std::runtime_error("Cancelled");
  }

  void cancel() {
    cancelled = true;
    jni::ThreadScope scope;
    static const auto method = transport->getClass()->getMethod<void()>("cancel");
    method(transport);
  }

  void clearCookies() const {
    jni::ThreadScope scope;
    static const auto method = transport->getClass()->getMethod<void()>("clearCookies");
    try {
      method(transport);
    } catch (const jni::JniException&) {
      throw std::runtime_error("Cookie cleanup failed");
    }
  }

  core::Identity verify() const {
    try {
      return core::finish_viewer(readPage(std::string(core::session_url()), true, true));
    } catch (const std::exception&) {
      // A challenge, transport error or unrecognizable page proves nothing about login.
      return {};
    }
  }

  rust::Box<core::Parser> readPage(const std::string& url, bool configOnly, bool verify = false) const {
    auto parser = core::parser(configOnly);
    readBody(url, verify, false, [&](auto bytes) { parser->write(bytes); });
    return parser;
  }

  enum class Access { Public, Account, Attendance };

  void post(const core::WriteRequest& write) const {
    json(write.url, Access::Account, &write);
  }

  rust::Box<core::Body> json(const rust::String& url, Access access = Access::Public,
                             const core::WriteRequest* write = nullptr) const {
    auto data = core::body();
    int http = readBody(std::string(url), false, true, [&](auto bytes) { data->push(bytes); }, write);
    const auto failure = core::failure(*data, http, access != Access::Public,
                                       access == Access::Attendance, url);
    if (!failure.message.empty()) throw RequestError(std::string(failure.message), failure.review);
    return data;
  }

 private:
  template <typename Consume>
  int readBody(const std::string& url, bool verify, bool json, Consume consume,
               const core::WriteRequest* write = nullptr) const {
    jni::ThreadScope scope;
    static const auto open = transport->getClass()
        ->getMethod<jint(jni::alias_ref<jni::JString>, jboolean, jni::alias_ref<jni::JArrayByte>, jboolean)>("open");
    static const auto read = transport->getClass()
        ->getMethod<jint(jni::alias_ref<jni::JByteBuffer>)>("read");
    static const auto close = transport->getClass()->getMethod<void()>("close");
    int status;
    try {
      checkCancelled();
      jni::local_ref<jni::JArrayByte> payload;
      if (write) {
        const auto& bytes = write->payload;
        payload = jni::JArrayByte::newArray(bytes.size());
        if (!bytes.empty()) {
          payload->setRegion(0, bytes.size(), reinterpret_cast<const jbyte*>(bytes.data()));
        }
      }
      status = open(transport, jni::make_jstring(url), verify, payload, write && write->csrf);
      if (!json && (status < 200 || status >= 300)) {
        throw RequestError("HTTP " + std::to_string(status), status == 401);
      }
      auto buffer = jni::JByteBuffer::allocateDirect(32 * 1024);
      while (true) {
        const auto n = read(transport, buffer);
        if (n <= 0) break;
        checkCancelled();
        consume(rust::Slice<const uint8_t>(buffer->getDirectBytes(), static_cast<size_t>(n)));
      }
    } catch (const jni::JniException& e) {
      // Convert while this worker is still attached to the JVM.
      close(transport);
      auto message = e.getThrowable()->getMessage();
      throw std::runtime_error(message ? message->toStdString() : "Android transport error");
    } catch (...) {
      close(transport);
      throw;
    }
    close(transport);
    checkCancelled();
    return status;
  }
};

} // namespace margelo::nitro::seekmate
