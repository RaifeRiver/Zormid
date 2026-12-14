# Data Types

| Type                                            | Description                                                                                                |
|-------------------------------------------------|------------------------------------------------------------------------------------------------------------|
| `string`                                        | `uint32` length followed by content                                                                        |
| `x[]`                                           | Array of type `x` defined as `uint32` length followed by the data                                          |
| `user_id`                                       | 12 byte user ID                                                                                            |
| `status`                                        | `uint32` enum<br>`0` - Offline<br>`1` - Online                                                             |
| `user`                                          | id: `user_id`<br>username: `string`<br>avatar: `string`<br>status: `status`                                |
| `channel_id`                                    | 20 byte channel ID                                                                                         |
| `channel`                                       | id: `channel_id`<br>type: `channel_type`<br>name: `string`<br>parent: `channel_id?`                        |
| `message`                                       | from: `user_id`<br>content: `string`<br>username: `string`<br>timestamp: `int64`<br>reply_index: `uint32?` |
| `file_id`                                       | 20 byte SHA1 hash of the file contents                                                                     |
| `upload_status`                                 | `uint8` enum<br>`0` - Upload<br>`1` - File too large<br>`2` - File already uploaded                        |
| `session_id`                                    | 16 byte session ID                                                                                         |
| `bool`                                          | 1 byte boolean value                                                                                       |
| `channel_type`                                  | `uint32` enum<br>`0` - Text<br>`1` - Voice<br>`2` - Category                                               |
| `extended_channel_base[!channel.parent]`        | channel: `channel`<br>users: `channel_user[]`<br>roles: `role[]`                                           |
| `extended_channel_base[channel.parent]`         | channel: `channel`                                                                                         |
| `extended_channel[base_channel.channel.type=0]` | base_channel: `extended_channel_base`<br>message_count: `uint32`<br>last_read: `uint32`                    |
| `extended_channel[base_channel.channel.type=1]` | base_channel: `extended_channel_base`<br>active_users: `user_id[]`                                         |
| `extended_channel[base_channel.channel.type=2]` | base_channel: `extended_channel_base`<br>children: `extended_channel[]`                                    |
| `x?`                                            | Optional, `bool`, if true followed by value of type `x`                                                    |
| `channel_user`                                  | id: `user_id`<br>roles: `role_id[]`                                                                        |
| `role_id`                                       | 8 byte role ID                                                                                             |
| `role`                                          | id: `role_id`<br>name: `string`<br>colour: `colour`                                                        |
| `colour`                                        | red: `uint8`<br>green: `uint8`<br>blue: `uint8`                                                            |

# Server To Client

| ID     | Data                                                                                                    | Description                                                                    |
|--------|---------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------|
| `0x0`  | username: `string`<br>avatar_url: `string`                                                              | Client successfully authenticated                                              |
| `0x1`  | friends: `user[]`                                                                                       | Response to friend list request or sent when the friend list is modified       |
| `0x2`  | user_id: `user_id`<br>username: `string`                                                                | Response to username request                                                   |
| `0x3`  | channels: `extended_channel[]`                                                                          | Response to channel list request or sent when the user's channel list changes  |
| `0x4`  | channel: `channel_id`<br>index: `uint32`<br>message: `message`                                                             | Received message                                                               |
| `0x5`  | channel: `extended_channel`                                                                             | Response to channel info request or when the channel info changes              |
| `0x6`  | channel_id: `channel_id`<br>first_message: `uint32`<br>message_count: `uint32`<br>messages: `message[]` | Response to channel message request                                            |
| `0x7`  | file_id: `file_id`<br>status: `upload_status`                                                           | Response to file upload request                                                |
| `0x8`  | sessions: `string[]`                                                                                    | Response to session info request, each string is the user agent of the session |
| `0x9`  | user: `user`                                                                                            | Response to user info request or sent when a user's info changes               |
| `0xA`  | channel: `extended_channel`                                                                             | User added to channel                                                          |
| `0xB`  | channel_id: `channel_id`                                                                                | User removed from channel                                                      |
| `0xC`  | channel_id: `channel_id`<br>user_id: `user_id`<br>typing: `bool`                                        | User started or stopped typing in a channel                                    |
| `0xD`  | user_id: `user_id`                                                                                      | User joined the current call                                                   |
| `0xE`  | response: `bool`<br>offer: `string`                                                                     | Offer to join rtc connection                                                   |
| `0xF`  | from: `user_id`<br>candidate: `string`<br>sdp_mid: `string`<br>sdp_mline_index: `uint32`                | Rtc connection candidate                                                       |
| `0x10` | channel_id: `channel_id`<br>user_id: `user_id`                                                          | User left a call                                                               |
| `0x11` | channel_id: `channel_id`<br>user_id: `user_id`                                                          | User joined a call                                                             |
| `0x12` | channel_id: `channel_id`<br>index: `uint32`<br>content: `string`                                        | Message edited, content length 0 means message deleted                         |
| `0x13` | file_id: `file_id`                                                                                      | File uploaded successfully                                                     |

# Client To Server

| ID     | Data                                                                                          | Description                                                                |
|--------|-----------------------------------------------------------------------------------------------|----------------------------------------------------------------------------|
| `0x0`  | user_id: `user_id`<br>session_id: `session_id`                                                | Attempts to authenticate the connection                                    |
| `0x1`  | N/A                                                                                           | Requests the user's friend list from the server                            |
| `0x2`  | user_id: `user_id`                                                                            | Requests the username of user with id `user_id`                            |
| `0x3`  | user_id: `user_id`                                                                            | Accepts friend request from user with id `user_id`                         |
| `0x4`  |                                                                                               | Requests list of channels that the current user is in                      |
| `0x5`  | channel_id: `channel_id`<br>content: `string`<br>reply_index: `uint32?`                       | Sends a message                                                            |
| `0x6`  | channel_id: `channel_id`                                                                      | Requests channel info for a specific channel                               |
| `0x7`  | type: `channel_type`<br>name: `string`<br>users: `user_id[]`<br>parent_channel: `channel_id?` | Creates a channel, does not implicitly contain the current user            |
| `0x8`  | channel_id: `channel_id`<br>first_message: `uint32`                                           | Requests 50 messages from a specified start index                          |
| `0x9`  | username: `string`                                                                            | Changes the current user's username                                        |
| `0xA`  | channel_id: `channel_id`<br>users: `user_id[]`                                                | Replaces the channel's entire user list with the specified                 |
| `0xB`  | file_id: `file_id`<br>file_size: `uint32`                                                     | Requests to upload a file with given id and size                           |
| `0xC`  | file_id: `file_id`<br>file_name: `string`<br>data: `uint8[]`                                  | Uploads a file, should only be done after successful upload request        |
| `0xD`  |                                                                                               | Requests list of the user agents of the current user's sessions            |
| `0xE`  | user_agent: `string`                                                                          | Logs out sessions with the specified user agent                            |
| `0xF`  | avatar_url: `string`                                                                          | Sets the current user's avatar URL, upload the file first if necessary     |
| `0x10` | typing: `bool`<br>channel_id: `channel_id`                                                    | Sets whether the client is typing                                          |
| `0x11` | channel_id: `channel_id`                                                                      | Requests to join a voice call                                              |
| `0x12` | user_id: `user_id`<br>response: `bool`<br>offer: `string`                                     | Send offer to join rtc connection                                          |
| `0x13` | user_id: `user_id`<br>candidate: `string`<br>sdp_mid: `string`<br>sdp_mline_index: `uint32`   | Send rtc connection candidate                                              |
| `0x14` | N/A                                                                                           | Leaves the current call                                                    |
| `0x15` | channel_id: `channel_id`<br>message: `uint32`                                                 | Marks all messages up to message as read                                   |
| `0x16` | channel_id: `channel_id`<br>index: `uint32`<br>content: `string`                              | Edits a sent message from this user, content lengtht 0 deletes the message |
| `0x17` | channel_id: `channel_id`                                                                      | Leaves a channel                                                           |
| `0x18` | user_id: `user_id`                                                                            | Removes a friend                                                           |
| `0x19` | channel_id: `channel_id`<br>name: `string`<br>colour: `colour`<br>users: `user_id[]`          | Creates a user role for a channel                                          |
| `0x1A` | channel_id: `channel_id`<br>role: `role`                                                      | Edits a user role                                                          |
| `0x1B` | channel_id: `channel_id`<br>user_id: `user_id`<br>roles: `role_id[]`                          | Sets a user's channel roles                                                |
| `0x1C` | channel_id: `channel_id`<br>name: `string`                                                    | Renames the channel                                                        |
| `0x1D` | channel_id: `channel_id`<br>role_id: `role_id`                                                | Deletes a channel role                                                     |
| `0x1E` | channel_id: `channel_id`                                                                      | Deletes a channel                                                          |
| `0x1F` | channel_id: `channel_id`<br>roles: `role_id[]`                                                | Reorders channel roles, first is higher priority                           |