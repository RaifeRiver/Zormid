# Zormid

Zormid is a web-based chat app designed for self-hosting with low-spec servers.

It is designed for chatting to friends in real time over the internet.

![Home page](docs/home.png)

## Features
 - Low server requirements
 - Free and open source
 - Either self-hosting or use our server
 - Channels with multiple users
 - File uploads with configurable limits
 - Voice/video calls with multiple users
 - Group channels into nestable categories
 - Open API documentation to allow making custom clients

## Limitations
 - Requires Linux server
 - Only officially supports web clients
 - No permissions, all users can do everything

**NOTE: Zormid is currently WIP and these limitations will likely be addressed soon.**

## Hosting
It requires a Linux server as it relies on POSIX features. The default port is `8443` however this can be changed in `data/zormid.conf`.

### VAPID keys
Notifications require a VAPID key pair to function. These can be generated with https://knock.app/tools/vapid-key-generator and set in `data/zormid.conf`. This is not required for any other features.

### HTTPS Certificate
Zormid requires an HTTPS certificate and private key specified in `data/zormid.conf`. This can be generated using `certbot certonly --manual -d <insert domain here> --preferred-challenges dns`

### Pre-built
Download the latest [release](https://github.com/RaifeRiver/zormid/releases) from GitHub and extract. Run `./zormid` in the `bin` directory.

### Manual compilation
Make sure you have gcc and CMake installed. Then run the following commands:
```Bash
git clone -b production https://github.com/RaifeRiver/Zormid.git
cd Zormid
mkdir cmake-build-release
cd cmake-build-release
cmake .. -DCMAKE_BUILD_TYPE=Release
cmake --build . --config Release -j $(nproc)
```
The executable will be located at `cmake-build-release/zormid`. Run it from the `cmake-build-release` directory.

## Why did I make this?
I wanted to learn how online chat apps work and make something I could actually use (if I can convince anyone else to use it). Also, it is incredibly lightweight with the custom web server written in C++ using just ~6MB of RAM thanks to using raw posix sockets instead of large bloated libraries.