cmake_minimum_required(VERSION 3.22)
project(SeekMateNative LANGUAGES CXX)
set(CMAKE_CXX_STANDARD 20)

add_library(SeekMateNative SHARED src/main/cpp/OnLoad.cpp ../cpp/HybridSeekMate.cpp)
include(../nitrogen/generated/android/SeekMateNative+autolinking.cmake)

set(triple_arm64-v8a aarch64-linux-android)
set(triple_armeabi-v7a armv7-linux-androideabi)
set(triple_x86 i686-linux-android)
set(triple_x86_64 x86_64-linux-android)
set(rust_dir "${CMAKE_CURRENT_SOURCE_DIR}/../rust")
set(profile debug)
if(NOT CMAKE_BUILD_TYPE STREQUAL "Debug")
  set(profile release)
  set(cargo_flags --release)
endif()
set(archive "${rust_dir}/target/${triple_${ANDROID_ABI}}/${profile}/libseekmate_bridge.a")

# Always ask Cargo: it tracks Rust inputs, the lockfile and generated cxx headers.
add_custom_target(seekmate_rust
  COMMAND ${CMAKE_COMMAND} -E env "ANDROID_NDK_HOME=${ANDROID_NDK}" "CARGO_TARGET_DIR=${rust_dir}/target"
          cargo ndk -t ${ANDROID_ABI} --platform ${ANDROID_PLATFORM_LEVEL} build --locked -p seekmate-bridge ${cargo_flags}
  WORKING_DIRECTORY "${rust_dir}"
  BYPRODUCTS "${archive}"
  VERBATIM)
add_dependencies(SeekMateNative seekmate_rust)
target_include_directories(SeekMateNative PRIVATE ../cpp "${rust_dir}/target/cxxbridge")
target_link_libraries(SeekMateNative "${archive}" android log)
