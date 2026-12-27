const fs = require("node:fs");
const read = (p) => fs.readFileSync(p, "utf8");
let original = read("docs/index.html");
if (!original.includes("<script>const mapData="))
  original = require("node:child_process").execFileSync(
    "git",
    ["show", "nightfall-v1:docs/index.html"],
    { encoding: "utf8", maxBuffer: 50000000 },
  );
const script = original.indexOf("<script>const mapData=");
const icons = original.indexOf(",icons={", script);
const end = original.indexOf("};", icons) + 2;
const css = original.indexOf("*{box-sizing");
const tail = original.lastIndexOf("</script></body>");
if (css < 0 || script < 0 || icons < 0 || end <= icons || tail <= end)
  throw Error("Нужен оригинальный docs/index.html с ресурсами");
const js = require("esbuild").buildSync({
  entryPoints: ["game.js"],
  bundle: true,
  write: false,
  minify: true,
}).outputFiles[0].text;
const html =
  original.slice(0, css) +
  read("style.css") +
  "</style><body>" +
  read("body") +
  original.slice(script, end) +
  js.replaceAll("</script", "<\\/script") +
  original.slice(tail);
fs.writeFileSync("docs/index.html", html);
