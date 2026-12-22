import { test } from "node:test";
import { deepEqual, equal, ok } from "node:assert/strict";
import { groupPins } from "../src/lib/map-groups";
import { snapshot } from "../src/lib/offline";
import { stays } from "../src/lib/stays";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

test("nearby pins across cell boundaries preserve price-tag grouping", () => {
  const points = Array.from({length: 1200}, (_, i) => ({
    x: ((i * 787) % 4096) - 1400, y: ((i * 97) % 1223) - 611,
  }));
  const expected: number[][] = [];
  points.forEach(({ x, y }, i) => {
    const group = expected.find(([j]) =>
      Math.abs(points[j].x - x) < 106 && Math.abs(points[j].y - y) < 42);
    if (group) group.push(i);
    else expected.push([i]);
  });
  deepEqual(groupPins(points), expected);
});

test("dense maps handle duplicate coordinates and exact label edges", () => {
  deepEqual(groupPins([]), []);
  deepEqual(groupPins([{x:0,y:0},{x:106,y:0},{x:0,y:42},{x:1,y:1}]), [[0,3],[1],[2]]);
  equal(groupPins(Array(10000).fill({x:12,y:12}))[0].length, 10000);
});

test("offline history expires in one day and contains only public summaries", () => {
  const result = snapshot(stays.map(stay => ({
    ...stay, photo:"private", photos:["private"], description:"private", host:"private",
  })), 123);
  equal(result.expires, 123 + 86400000);
  equal(result.items.length, 6);
  deepEqual(result.items.map(s => s.id), stays.slice(0, 6).map(s => s.id));
  ok(!JSON.stringify(result).includes("private"));
  deepEqual(Object.keys(result.items[0]).sort(),
    ["area", "city", "guests", "id", "kind", "monthly", "name", "rate"]);
});

test("service worker falls back only for same-origin document navigations", async () => {
  const origin = "https://stays.example";
  const handlers: Record<string, (event: unknown) => void> = {};
  const fallback = new Response("Offline");
  const cache = {
    match: (path: string) => path === "/offline.html" ? fallback : undefined,
  };
  let online = false;
  const live = new Response("Online");
  runInNewContext(readFileSync("public/sw.js", "utf8"), {
    URL, Response,
    self: {
      location: { origin },
      addEventListener: (key: string, fn: (event: unknown) => void) => { handlers[key] = fn; },
    },
    caches: { open: async () => cache },
    fetch: () => online ? Promise.resolve(live) : Promise.reject(new Error("offline")),
  });
  function request(url: string, mode = "navigate", method = "GET") {
    let result: Promise<Response> | undefined;
    handlers.fetch({
      request: { url, mode, method },
      respondWith: (response: Promise<Response>) => { result = response; },
    });
    return result;
  }
  equal(await request(origin + "/"), fallback);
  equal(request(origin + "/auth", "cors"), undefined);
  equal(request(origin + "/api", "navigate", "POST"), undefined);
  equal(request("https://other.example/"), undefined);
  online = true;
  equal(await request(origin + "/"), live);
});
