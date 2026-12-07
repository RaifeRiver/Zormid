import * as base64 from "./base64.js";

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
    }
};

let users = {};

function processElement(element, user, field) {
    let value = user[field];
    if (value) {
        let encodedID = base64.encodeURL(user.userID);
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
                child.style["background-color"] = `var(--theme-${value === 0 ? "offline" : "online"}-color)`;
            }
        }
    }
}

export function updateUserData(user) {
    if (users[user.userID]) {
        Object.assign(users[user.userID], user);
    }
    else {
        users[user.userID] = user;
    }
    for (let field of Object.keys(USER_FIELDS)) {
        processElement(document, users[user.userID], field);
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