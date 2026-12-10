cmake_minimum_required(VERSION 4.3.1)

project(zormid)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_SCAN_FOR_MODULES OFF)

include(ExternalProject)

set(OPENSSL_INSTALL_DIR ${CMAKE_BINARY_DIR}/openssl)
set(OPENSSL_INCLUDE_DIR ${OPENSSL_INSTALL_DIR}/include)
set(OPENSSL_SSL_LIB ${OPENSSL_INSTALL_DIR}/lib/libssl.a)
set(OPENSSL_CRYPTO_LIB ${OPENSSL_INSTALL_DIR}/lib/libcrypto.a)
ExternalProject_Add(openssl GIT_REPOSITORY https://github.com/openssl/openssl.git GIT_TAG openssl-4.1.1 UPDATE_DISCONNECTED ON BUILD_IN_SOURCE ON CONFIGURE_COMMAND <SOURCE_DIR>/Configure linux-x86_64 --prefix=${OPENSSL_INSTALL_DIR} --libdir=lib no-shared no-module no-engine no-dso no-err no-filenames no-autoerrinit no-deprecated no-legacy no-cms no-comp no-srp no-psk no-dtls no-ocsp no-ts no-ct no-gost no-sm2 no-sm3 no-sm4 no-aria no-bf no-blake2 no-camellia no-cast no-des no-idea no-md2 no-md4 no-mdc2 no-rc2 no-rc4 no-rc5 no-rmd160 no-seed no-siphash no-siv no-whirlpool no-scrypt no-argon2 no-quic no-ssl3 no-tls1 no-tls1_1 no-weak-ssl-ciphers -Os -ffunction-sections -fdata-sections -fno-asynchronous-unwind-tables BUILD_COMMAND make -j build_libs INSTALL_COMMAND make install_dev BUILD_BYPRODUCTS ${OPENSSL_SSL_LIB} ${OPENSSL_CRYPTO_LIB})

file(MAKE_DIRECTORY ${OPENSSL_INCLUDE_DIR})

add_library(OpenSSL::Crypto STATIC IMPORTED GLOBAL)
set_target_properties(OpenSSL::Crypto PROPERTIES IMPORTED_LOCATION ${OPENSSL_CRYPTO_LIB} INTERFACE_INCLUDE_DIRECTORIES ${OPENSSL_INCLUDE_DIR} INTERFACE_LINK_LIBRARIES "dl;pthread")
add_dependencies(OpenSSL::Crypto openssl)

add_library(OpenSSL::SSL STATIC IMPORTED GLOBAL)
set_target_properties(OpenSSL::SSL PROPERTIES IMPORTED_LOCATION ${OPENSSL_SSL_LIB} INTERFACE_INCLUDE_DIRECTORIES ${OPENSSL_INCLUDE_DIR} INTERFACE_LINK_LIBRARIES OpenSSL::Crypto)
add_dependencies(OpenSSL::SSL openssl)

file(GLOB_RECURSE SRC_FILES CONFIGURE_DEPENDS src/*.cpp)
add_executable(zormid ${SRC_FILES})

target_include_directories(zormid PUBLIC src)
target_include_directories(zormid PUBLIC lib)

target_link_libraries(zormid PRIVATE OpenSSL::Crypto)
target_link_libraries(zormid PRIVATE OpenSSL::SSL)

target_compile_options(zormid PRIVATE -fno-asynchronous-unwind-tables -fno-pie)
target_link_options(zormid PRIVATE -static-libstdc++ -static-libgcc -no-pie $<$<NOT:$<CONFIG:Debug>>:-Wl,--strip-all> -Wl,--gc-sections -Wl,--as-needed)