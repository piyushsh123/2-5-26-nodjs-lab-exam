const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = 3000;
const DATA_FILE = path.join(__dirname, "data.json");

function ensureDataFile() {
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify([], null, 2));
  }
}

function readData() {
  ensureDataFile();
  const raw = fs.readFileSync(DATA_FILE, "utf8");
  return JSON.parse(raw);
}

function writeData(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, { "Content-Type": "application/json" });
  res.end(JSON.stringify(payload, null, 2));
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";

    req.on("data", (chunk) => {
      body += chunk;
    });

    req.on("end", () => {
      if (!body) {
        resolve({});
        return;
      }

      try {
        resolve(JSON.parse(body));
      } catch (error) {
        reject(new Error("Invalid JSON body"));
      }
    });

    req.on("error", reject);
  });
}

function getIdFromUrl(url) {
  const parts = url.split("/").filter(Boolean);
  return parts.length === 2 ? Number(parts[1]) : null;
}

const server = http.createServer(async (req, res) => {
  const { method, url } = req;

  if (!url.startsWith("/users")) {
    sendJson(res, 404, { message: "Route not found" });
    return;
  }

  try {
    const users = readData();
    const userId = getIdFromUrl(url);

    if (method === "GET" && url === "/users") {
      sendJson(res, 200, users);
      return;
    }

    if (method === "GET" && userId !== null) {
      const user = users.find((item) => item.id === userId);

      if (!user) {
        sendJson(res, 404, { message: "User not found" });
        return;
      }

      sendJson(res, 200, user);
      return;
    }

    if (method === "POST" && url === "/users") {
      const body = await parseBody(req);

      if (!body.name || !body.email) {
        sendJson(res, 400, { message: "name and email are required" });
        return;
      }

      const newUser = {
        id: users.length ? users[users.length - 1].id + 1 : 1,
        name: body.name,
        email: body.email,
      };

      users.push(newUser);
      writeData(users);
      sendJson(res, 201, { message: "User created", user: newUser });
      return;
    }

    if (method === "PUT" && userId !== null) {
      const index = users.findIndex((item) => item.id === userId);

      if (index === -1) {
        sendJson(res, 404, { message: "User not found" });
        return;
      }

      const body = await parseBody(req);

      if (!body.name || !body.email) {
        sendJson(res, 400, { message: "name and email are required" });
        return;
      }

      users[index] = {
        id: userId,
        name: body.name,
        email: body.email,
      };

      writeData(users);
      sendJson(res, 200, { message: "User replaced", user: users[index] });
      return;
    }

    if (method === "PATCH" && userId !== null) {
      const index = users.findIndex((item) => item.id === userId);

      if (index === -1) {
        sendJson(res, 404, { message: "User not found" });
        return;
      }

      const body = await parseBody(req);

      users[index] = {
        ...users[index],
        ...body,
        id: userId,
      };

      writeData(users);
      sendJson(res, 200, { message: "User updated", user: users[index] });
      return;
    }

    if (method === "DELETE" && userId !== null) {
      const index = users.findIndex((item) => item.id === userId);

      if (index === -1) {
        sendJson(res, 404, { message: "User not found" });
        return;
      }

      const deletedUser = users[index];
      users.splice(index, 1);
      writeData(users);
      sendJson(res, 200, { message: "User deleted", user: deletedUser });
      return;
    }

    sendJson(res, 405, { message: "Method not allowed" });
  } catch (error) {
    sendJson(res, 500, { message: error.message });
  }
});

server.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});