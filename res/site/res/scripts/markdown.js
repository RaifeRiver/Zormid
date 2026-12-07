const LIST_BULLET = 0;
const LIST_NUMBERED = 1;

let fileTemplate = document.getElementById("file-template");
let videoTemplate = document.getElementById("video-template");
let audioTemplate = document.getElementById("audio-template");

document.addEventListener("click", (event) => {
    let videoStartButton = event.target.closest(".markdown-video-start");
    if (videoStartButton) {
        let video = videoStartButton.parentElement.querySelector("video");
        video.play().then(() => {
            videoStartButton.parentElement.querySelector(".markdown-video-controls").style.display = "flex";
            videoStartButton.style.display = "none";
        }).catch((error) => {
            console.error(`Failed to play video: ${error}`);
        });
    }
    let videoPlayButton = event.target.closest(".markdown-video-play");
    if (videoPlayButton) {
        let video = videoPlayButton.parentElement.parentElement.querySelector("video");
        if (!video.paused && !video.ended) {
            video.pause();
            videoPlayButton.innerHTML = "<i class=\"fa-solid fa-play\"></i>";
        }
        else {
            video.play().then(() => {
                videoPlayButton.innerHTML = "<i class=\"fa-solid fa-pause\"></i>";
            }).catch((error) => {
                console.error(`Failed to play video: ${error}`);
            });
        }
    }
    let videoFullscreenButton = event.target.closest(".markdown-video-fullscreen");
    if (videoFullscreenButton) {
        let container = videoFullscreenButton.parentElement.parentElement;
        if (container === document.fullscreenElement) {
            document.exitFullscreen().then(() => {
                videoFullscreenButton.innerHTML = "<i class=\"fa-solid fa-expand\"></i>";
                container.class = "markdown-video-container";
            }).catch((error) => {
                console.error(`Failed to exit fullscreen: ${error}`);
            });
        }
        else {
            container.requestFullscreen().then(() => {
                videoFullscreenButton.innerHTML = "<i class=\"fa-solid fa-compress\"></i>";
                container.class = "markdown-video-container markdown-video-container-fullscreen";
            }).catch((error) => {
                console.error(`Failed to enter fullscreen: ${error}`);
            });
        }
    }

    let audioPlayButton = event.target.closest(".markdown-audio-play");
    if (audioPlayButton) {
        let audio = audioPlayButton.parentElement.querySelector("audio");
        if (!audio.paused && !audio.ended) {
            audio.pause();
            audioPlayButton.innerHTML = "<i class=\"fa-solid fa-lg fa-play\"></i>";
        }
        else {
            audio.play().then(() => {
                audioPlayButton.innerHTML = "<i class=\"fa-solid fa-lg fa-pause\"></i>";
            }).catch((error) => {
                console.error(`Failed to play audio: ${error}`);
            });
        }
    }
});

function formatTime(seconds) {
    let hours = Math.floor(seconds / 3600);
    seconds -= hours * 60;
    let minutes = Math.floor(seconds / 60);
    seconds = Math.floor(seconds - minutes * 60);
    return hours > 0 ? `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}` : `${minutes}:${String(seconds).padStart(2, "0")}`;
}

function fetchFile(file) {
    let id = btoa(file);
    fetch(file).then(async (response) => {
        let loadingFile = document.querySelector(`div.file[data-src="${id}"]`);
        delete loadingFile.dataset.src;
        if (response.status !== 200) {
            loadingFile.innerHTML = "Failed to load file";
            return;
        }
        let mimeType = response.headers.get("Content-Type") || "unknown";
        if (mimeType.startsWith("image/")) {
            loadingFile.outerHTML = `<img src="${URL.createObjectURL(await response.blob())}" class="markdown-image">`;
        }
        else if (mimeType.startsWith("video/")) {
            let videoElement = videoTemplate.content.cloneNode(true);
            let video = videoElement.querySelector("video");
            let parent = loadingFile.parentElement;
            let src = URL.createObjectURL(await response.blob());
            video.addEventListener("ended", () => {
                let video = parent.querySelector(`.markdown-video-container video[src="${src}"]`);
                video.currentTime = 0;
                let videoContainer = video.parentElement;
                videoContainer.querySelector(".markdown-video-controls").style.display = "none";
                videoContainer.querySelector(".markdown-video-start").style.display = "block";
            })
            video.src = src;
            loadingFile.replaceWith(videoElement);
        }
        else if (mimeType.startsWith("audio/")) {
            let audioElement = audioTemplate.content.cloneNode(true);
            let audio = audioElement.querySelector("audio");
            let parent = loadingFile.parentElement;
            audio.addEventListener("loadedmetadata", () => {
                parent.querySelector(".file-size").textContent = `${formatTime(audio.currentTime)}/${formatTime(audio.duration)}`;
            });
            let lastTime = audio.currentTime;
            audio.addEventListener("timeupdate", () => {
                let time = Math.floor(audio.currentTime);
                if (time !== lastTime) {
                    lastTime = time;
                    parent.querySelector(".file-size").textContent = `${formatTime(time)}/${formatTime(audio.duration)}`;
                }
            });
            let src = URL.createObjectURL(await response.blob());
            audio.addEventListener("ended", () => {
                parent.querySelector(`.markdown-audio-container audio[src="${src}"]`).parentElement.querySelector(".markdown-audio-play").innerHTML = "<i class=\"fa-solid fa-lg fa-play\"></i>";
            })
            audio.src = src;
            audioElement.querySelector(".file-name").textContent = atob(response.headers.get("Zormid-File-Name")) || file.substring(file.lastIndexOf("/") + 1);
            audioElement.querySelector(".file-size").textContent = "0:00/0:00";
            loadingFile.replaceWith(audioElement);
        }
        else {
            let fileNode = fileTemplate.content.cloneNode(true);
            fileNode.firstElementChild.dataset.download = id;
            let name = atob(response.headers.get("Zormid-File-Name")) || file.substring(file.lastIndexOf("/") + 1);
            fileNode.firstElementChild.dataset.name = btoa(name);
            fileNode.querySelector(".file-name").textContent = name;
            let fileSize = response.headers.get("Content-Length");
            if (fileSize) {
                let size = parseInt(fileSize);
                if (size < 1024) {
                    fileSize = `${size}B`;
                }
                else if (size < 1024 * 1024) {
                    fileSize = `${(size / 1024).toFixed(2)}KB`;
                }
                else if (size < 1024 * 1024 * 1024) {
                    fileSize = `${(size / (1024 * 1024)).toFixed(2)}MB`;
                }
                else if (size < 1024 * 1024 * 1024 * 1024) {
                    fileSize = `${(size / (1024 * 1024 * 1024)).toFixed(2)}GB`;
                }
                else {
                    fileSize = `${(size / (1024 * 1024 * 1024 * 1024)).toFixed(2)}TB`;
                }
            }
            else {
                fileSize = "Unknown";
            }
            fileNode.querySelector(".file-size").textContent = fileSize;
            loadingFile.replaceWith(fileNode);
            delete loadingFile.dataset.src;
        }
    });
    return `<div class="file" data-src="${id}"><div class="loading-icon"></div></div>`;
}

function processInline(markdown) {
    markdown = markdown.replaceAll("&", "&amp;");
    markdown = markdown.replaceAll("<", "&lt;");
    markdown = markdown.replaceAll(">", "&gt;");
    markdown = markdown.replaceAll("\\\\", "&bsol;");
    markdown = markdown.replaceAll("\\`", "&grave;");
    markdown = markdown.replaceAll("\\*", "&ast;");
    markdown = markdown.replaceAll("\\_", "&lowbar;");
    markdown = markdown.replaceAll("\\{", "&lbrace;");
    markdown = markdown.replaceAll("\\}", "&rbrace;");
    markdown = markdown.replaceAll("\\[", "&lbrack;");
    markdown = markdown.replaceAll("\\]", "&rbrack;");
    markdown = markdown.replaceAll("\\&lt;", "&lt;");
    markdown = markdown.replaceAll("\\&gt;", "&gt;");
    markdown = markdown.replaceAll("\\(", "&lpar;");
    markdown = markdown.replaceAll("\\)", "&rpar;");
    markdown = markdown.replaceAll("\\#", "&num;");
    markdown = markdown.replaceAll("\\+", "&plus;");
    markdown = markdown.replaceAll("\\-", "&#45;");
    markdown = markdown.replaceAll("\\.", "&period;");
    markdown = markdown.replaceAll("\\!", "&excl;");
    markdown = markdown.replaceAll("\\|", "&mid;");
    markdown = markdown.replace(/`(.*)`/g, "<code>$1</code>");
    markdown = markdown.replace(/\*\*(.*)\*\*/g, "<strong>$1</strong>");
    markdown = markdown.replace(/(https?:\/\/[^)]*)|__(.*?)__/g, (_, link, text) => link || `<strong>${text}</strong>`);
    markdown = markdown.replace(/\*(.*)\*/g, "<em>$1</em>");
    markdown = markdown.replace(/(https?:\/\/[^)]*)|_(.*?)_/g, (_, link, text) => link || `<em>${text}</em>`);
    markdown = markdown.replace(/~~(.*)~~/g, "<s>$1</s>");
    markdown = markdown.replace(/!\[(.*)]\((.*)\)/g, (_, name, src) => fetchFile(src));
    markdown = markdown.replace(/(?<![("])(https?:\/\/.*)/g, "<a href=\"$1\">$1</a>");
    markdown = markdown.replace(/\[(.*)]\((.*)\)/g, "<a href=\"$2\">$1</a>");
    for (let i = 0; i < markdown.length; i++) {
        let startIndex = markdown.indexOf("[", i);
        if (startIndex === -1) {
            break;
        }
        let endIndex = markdown.indexOf("]", startIndex);
        if (endIndex === -1 || markdown.charAt(endIndex + 1) !== "{") {
            continue;
        }
        let formattingEndIndex = markdown.indexOf("}", endIndex);
        let text = markdown.substring(startIndex + 1, endIndex);
        let formatting = markdown.substring(endIndex + 2, formattingEndIndex);
        let style = "";
        for (let format of formatting.split(";")) {
            let parts = format.split("=", 2);
            if (parts.length < 2) {
                continue;
            }
            if (parts[0] === "color" || parts[0] === "colour") {
                style += `color:${parts[1]};`;
            }
            else if (parts[0] === "background") {
                style += `background:${parts[1]};`;
            }
        }
        markdown = markdown.slice(0, startIndex) + `<span style="${style}">${text}</span>` + markdown.slice(formattingEndIndex + 1);
    }
    return markdown;
}

export function convertToHTML(markdown) {
    let html = "";
    let lists = [];
    let blockquote = false;
    let codeblock = false;
    let endList = () => {
        if (lists.at(-1).type === LIST_NUMBERED) {
            html += "</ol>";
        }
        else {
            html += "</ul>";
        }
        lists.pop();
    };
    let endBlockquote = () => {
        if (blockquote) {
            html += "</blockquote>";
            blockquote = false;
        }
    };
    for (let line of markdown.split("\n")) {
        if (/^ *[0-9]+\. /gm.test(line.trimStart())) {
            line = line.replaceAll("\t", "    ");
            let indent = line.length - line.trimStart().length;
            let number = parseInt(line.substring(0, line.indexOf(".")).trimStart());
            let list = lists.at(-1);
            if (list && list.type === LIST_NUMBERED) {
                if (list.indent === indent) {
                    if (list.lastNumber < number) {
                        list.lastNumber = number;
                        html += `<li value=${number}>${processInline(line.substring(line.indexOf(".") + 1))}</li>`;
                    }
                    else {
                        endList();
                        lists.push({type: LIST_NUMBERED, indent: indent, lastNumber: number});
                        html += `<ol type="1"><li value=${number}>${processInline(line.substring(line.indexOf(".") + 1))}</li>`;
                    }
                }
                else if (list.indent > indent) {
                    while (list && list.indent > indent) {
                        endList();
                        list = lists.at(-1);
                    }
                    if (list && list.type === LIST_NUMBERED && list.indent === indent) {
                        list.lastNumber = number;
                        html += `<li value=${number}>${processInline(line.substring(line.indexOf(".") + 1))}</li>`;
                    }
                    else {
                        if (list && list.indent === indent) {
                            endList();
                        }
                        lists.push({type: LIST_NUMBERED, indent: indent, lastNumber: number});
                        html += `<ol type="1"><li value=${number}>${processInline(line.substring(line.indexOf(".") + 1))}</li>`;
                    }
                }
                else if (list.indent < indent) {
                    lists.push({type: LIST_NUMBERED, indent: indent, lastNumber: number});
                    html += `<ol type="1"><li value=${number}>${processInline(line.substring(line.indexOf(".") + 1))}</li>`;
                }
            }
            else if (list && list.indent > indent) {
                line = line.replaceAll("\t", "    ");
                while (list && list.indent > indent) {
                    endList();
                    list = lists.at(-1);
                }
                if (list && list.indent === indent) {
                    if (list.type !== LIST_NUMBERED) {
                        endList();
                        list = lists.at(-1);
                        lists.push({type: LIST_NUMBERED, indent: indent, lastNumber: number});
                        html += `<ol type="1"><li value=${number}>${processInline(line.substring(line.indexOf(".") + 1))}</li>`;
                    }
                    else {
                        list.lastNumber = number;
                        html += `<li value=${number}>${processInline(line.substring(line.indexOf(".") + 1))}</li>`;
                    }
                }
                else {
                    lists.push({type: LIST_NUMBERED, indent: indent, lastNumber: number});
                    html += `<ol type="1"><li value=${number}>${processInline(line.substring(line.indexOf(".") + 1))}</li>`;
                }
            }
            else if (list && list.indent === indent) {
                endList();
                lists.push({type: LIST_NUMBERED, indent: indent, lastNumber: number});
                html += `<ol type="1"><li value=${number}>${processInline(line.substring(line.indexOf(".") + 1))}</li>`;
            }
            else {
                lists.push({type: LIST_NUMBERED, indent: indent, lastNumber: number});
                html += `<ol type="1"><li value=${number}>${processInline(line.substring(line.indexOf(".") + 1))}</li>`;
            }
            endBlockquote();
        }
        else if (/^ *[-+*] /gm.test(line)) {
            let indent = line.length - line.trimStart().length;
            let list = lists.at(-1);
            if (list && list.type === LIST_BULLET) {
                if (list.indent === indent) {
                    html += `<li>${processInline(line.substring(indent + 2))}</li>`;
                }
                else if (list.indent > indent) {
                    while (list && list.indent > indent) {
                        endList();
                        list = lists.at(-1);
                    }
                    if (list && list.type === LIST_BULLET && list.indent === indent) {
                        html += `<li>${processInline(line.substring(indent + 2))}</li>`;
                    }
                    else {
                        if (list && list.indent === indent) {
                            endList();
                        }
                        lists.push({type: LIST_BULLET, indent: indent});
                        html += `<ul><li>${processInline(line.substring(indent + 2))}</li>`;
                    }
                }
                else if (list.indent < indent) {
                    lists.push({type: LIST_BULLET, indent: indent});
                    html += `<ul><li>${processInline(line.substring(indent + 2))}</li>`;
                }
            }
            else if (list && list.indent > indent) {
                while (list && list.indent > indent) {
                    endList();
                    list = lists.at(-1);
                }
                if (list && list.indent === indent) {
                    if (list.type !== LIST_BULLET) {
                        endList();
                        list = lists.at(-1);
                        lists.push({type: LIST_BULLET, indent: indent});
                        html += `<ul><li>${processInline(line.substring(indent + 2))}</li>`;
                    }
                    else {
                        html += `<li>${processInline(line.substring(indent + 2))}</li>`;
                    }
                }
                else {
                    lists.push({type: LIST_BULLET, indent: indent});
                    html += `<ul><li>${processInline(line.substring(indent + 2))}</li>`;
                }
            }
            else if (list && list.indent === indent) {
                endList();
                lists.push({type: LIST_BULLET, indent: indent});
                html += `<ul><li>${processInline(line.substring(indent + 2))}</li>`;
            }
            else {
                lists.push({type: LIST_BULLET, indent: indent});
                html += `<ul><li>${processInline(line.substring(indent + 2))}</li>`;
            }
            endBlockquote();
        }
        else if (line.startsWith("> ") && !codeblock) {
            if (!blockquote) {
                html += `<blockquote>${processInline(line.substring(2))}`;
                blockquote = true;
            }
            else {
                html += `\n${processInline(line.substring(2))}`;
            }
        }
        else if (line.startsWith("```")) {
            if (!codeblock) {
                html += `<code class="markdown-codeblock">`;
                codeblock = true;
            }
            else {
                html.slice(0, -1);
                html += `</code>${processInline(line.substring(3))}`;
                codeblock = false;
            }
        }
        else {
            while (lists.length > 0) {
                endList();
            }
            endBlockquote();
            if (codeblock) {
                html += `${line}\n`;
                continue;
            }
            if (line.startsWith("###### ")) {
                html += `<h6>${processInline(line.substring(7))}</h6>`;
            }
            else if (line.startsWith("##### ")) {
                html += `<h5>${processInline(line.substring(6))}</h5>`;
            }
            else if (line.startsWith("#### ")) {
                html += `<h4>${processInline(line.substring(5))}</h4>`;
            }
            else if (line.startsWith("### ")) {
                html += `<h3>${processInline(line.substring(4))}</h3>`;
            }
            else if (line.startsWith("## ")) {
                html += `<h2>${processInline(line.substring(3))}</h2>`;
            }
            else if (line.startsWith("# ")) {
                html += `<h1>${processInline(line.substring(2))}</h1>`;
            }
            else if (line.trim().length > 0) {
                html += `<p>${processInline(line)}</p>`;
            }
            else {
                html += "<br>";
            }
        }
    }
    while (lists.length > 0) {
        endList();
    }
    return html;
}