import { game } from "./night.mjs";
const port = Number(process.env.PORT || 8741);
game().listen(port, "127.0.0.1", () => console.log("http://127.0.0.1:" + port));
