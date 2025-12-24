import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "antd/dist/reset.css";
import { Buffer } from "buffer";

// 为 mqtt 等库提供浏览器端 Buffer
if (!window.Buffer) {
  window.Buffer = Buffer;
}
// 某些依赖会读取 global
// eslint-disable-next-line @typescript-eslint/no-explicit-any
(window as any).global = window;

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
