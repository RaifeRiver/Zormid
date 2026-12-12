import json
import urllib.request

print("Fetching Unicode 18 emoji list...")
file, headers = urllib.request.urlretrieve("https://www.unicode.org/Public/18.0.0/emoji/emoji-test.txt", "emojis.txt")

print("Reading emoji list...")
with open(file, "r", encoding="utf-8") as file:
    contents = file.read()

print("Reading categories...")
categories = {}
try:
    with open("categories.txt", "r", encoding="utf-8") as file:
        for line in file:
            split = line.split("=")
            categories[split[0]] = split[1].strip()
except FileNotFoundError:
    pass

print("Parsing emoji list...")
jsonText = "{"
group = None
for line in contents.splitlines():
    line = line.strip()
    if not line:
        continue
    if line.startswith("#"):
        if line.startswith("# group: "):
            if group and group != "Component":
                jsonText = jsonText[:-1]
                jsonText += "},"
            group = line[9:]
            if group != "Component":
                print(f"Found group {group}")
                if not group in categories:
                    icon = input(f"Enter icon for {group}: ")
                    categories[group] = icon
                jsonText += f"\"{group}\":{{\"category_icon\":{json.dumps(categories[group])},"
        continue
    if group == "Component":
        continue
    splitLine = line.split("#", 1)
    type = splitLine[0].split(";")[1].strip()
    if type not in ("fully-qualified", "component"):
        continue
    data = splitLine[1].strip().split(" ")
    name = "_".join(data[2:]).lower()
    name = name.replace(":", "_").replace(".", "_").replace("-", "_").replace("&", "and").replace("“", "").replace("”", "").replace("(", "").replace(")", "").replace("!", "").replace("’", "").replace("*", "asterisk").replace("#", "hash").replace(",", "_")
    while "__" in name:
        name = name.replace("__", "_")
    emoji = json.dumps(data[0])
    jsonText += f"\"{name}\":{emoji},"
jsonText = jsonText[:-1] + "}}"

print("Writing emoji list...")
with open("emoji_list.json", "w", encoding="utf-8") as file:
    file.write(jsonText)

print("Writing categories...")
with open("categories.txt", "w", encoding="utf-8") as file:
    for category in categories:
        file.write(f"{category}={categories[category]}\n")

print("Successfully generated emoji list")