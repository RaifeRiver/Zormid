import * as base64 from "./base64.js";
import * as colours from "./colours.js";
import * as packets from "./packets.js";

const USER_FIELDS = {
    username: {
        id: "username",
        type: "text"
    },
    avatar: {
        id: "avatar",
        type: "src"
    },
    status: {
        id: "status",
        type: "status"
    },
    roles: {
        id: "role",
        type: "role"
    }
};

let users = {};
let roles = [];

function processElement(element, user, field) {
    let value = user[field];
    if (value) {
        let encodedID = base64.encodeURL(user.id);
        if (field === "avatar" && value === "DEFAULT") {
            value = "/res/images/default-avatar.png";
        }
        let data = USER_FIELDS[field];
        for (let child of element.querySelectorAll(`[data-user-id="${encodedID}"] .user-${data.id}`)) {
            if (data.type === "text") {
                if (child.tagName === "INPUT") {
                    child.value = value;
                }
                else {
                    child.textContent = value;
                }
            }
            else if (data.type === "src") {
                child.src = value;
            }
            else if (data.type === "status") {
                child.style.backgroundColor = `var(--theme-${value === packets.UserStatus.ONLINE ? "online" : "offline"}-color)`;
            }
            else if (data.type === "role") {
                let userRoles = roles.filter((r) => value.includes(r.id));
                if (userRoles.length === 1) {
                    child.style.color = colours.rgbToHex(userRoles[0].colour);
                }
                else if (userRoles.length > 1) {
                    let colour = "linear-gradient(to right, ";
                    for (let r of userRoles) {
                        colour += `${colours.rgbToHex(r.colour)}, `;
                    }
                    child.style.backgroundImage = colour.slice(0, -2) + ")";
                }
                else {
                    delete child.style.backgroundImage;
                }
            }
        }
    }
    else {
        if (field === "role") {
            let encodedID = base64.encodeURL(user.id);
            for (let child of element.querySelectorAll(`[data-user-id="${encodedID}"] .user-role`)) {
                delete child.style.color;
            }
        }
    }
}

export function updateUserData(user) {
    if (users[user.id]) {
        Object.assign(users[user.id], user);
        if (!user.role) {
            delete users[user.id].role;
        }
    }
    else {
        users[user.id] = user;
    }
    for (let field of Object.keys(USER_FIELDS)) {
        processElement(document, users[user.id], field);
    }
}

export function updateRoles(r) {
    roles = r;
    for (let user of Object.values(users)) {
        processElement(document, user, "role");
    }
}

export function initElement(element) {
    for (let user of Object.values(users)) {
        for (let field of Object.keys(USER_FIELDS)) {
            processElement(element, user, field);
        }
    }
}

export function getUserData(id) {
    return users[id];
}