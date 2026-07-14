import { createApp } from "./app.js";

const port = Number(process.env.PORT ?? 8787);
const server = createApp();

server.listen(port, "127.0.0.1", () => {
  console.log(`CHP reference server listening on http://127.0.0.1:${port}`);
});
