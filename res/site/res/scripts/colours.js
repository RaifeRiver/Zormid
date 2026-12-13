export function hexToRGB(hex) {
    if (hex.length !== 7) {
        throw new TypeError("Hex colour code must be length 7");
    }
    if (hex[0] !== "#") {
        throw new TypeError("Hex colour code must start with #");
    }
    let red = parseInt(hex.substring(1, 3), 16);
    let green = parseInt(hex.substring(3, 5), 16);
    let blue = parseInt(hex.substring(5, 7), 16);
    return [red, green, blue];
}

export function rgbToHex(rgb) {
    return `#${rgb[0].toString(16).padStart(2, "0")}${rgb[1].toString(16).padStart(2, "0")}${rgb[2].toString(16).padStart(2, "0")}`;
}