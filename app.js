const crypto = require("crypto");
const express = require("express");
const app = express();

const port = 3000;

app.use(express.json());

function setItemId(item, id = crypto.randomUUID()) {
    return { ...item, id };
}

function isEmptyItem(item) {
    const numKeys = Object.keys(item).length;
    return numKeys === 0 || (numKeys === 1 && "id" in item);
}

const items = [];

app.get("/items", (req, res) => {
    return res.status(200).json(items);
});

app.get("/items/:id", (req, res) => {
    const { id } = req.params;
    const item = items.find((item) => item.id === id);
    if (item) {
        return res.status(200).json(item);
    }
    return res.status(404).json({ error: "Item not found", id });
});

app.post("/items", (req, res) => {
    if (Array.isArray(req.body)) {
        const newItems = [];
        for (const item of req.body) {
            if (isEmptyItem(item)) {
                return res
                    .status(400)
                    .json({ error: "Empty JSON object is not allowed" });
            }
            const newItem = setItemId(item);
            newItems.push(newItem);
        }
        items.push(...newItems);
        return res.status(201).json(newItems);
    }
    if (isEmptyItem(req.body)) {
        return res
            .status(400)
            .json({ error: "Empty JSON object is not allowed" });
    }
    const newItem = setItemId(req.body);
    items.push(newItem);
    return res.status(201).json(newItem);
});

app.put("/items/:id", (req, res) => {
    if (isEmptyItem(req.body)) {
        return res
            .status(400)
            .json({ error: "Empty JSON object is not allowed" });
    }
    const { id } = req.params;
    const itemIndex = items.findIndex((item) => item.id === id);
    if (itemIndex === -1) {
        return res.status(404).json({ error: "Item not found", id });
    }
    const newItem = setItemId(req.body, id);
    items[itemIndex] = newItem;
    return res.status(200).json(newItem);
});

app.delete("/items", (req, res) => {
    items.length = 0;
    return res.sendStatus(204);
});

app.delete("/items/:id", (req, res) => {
    const { id } = req.params;
    const itemIndex = items.findIndex((item) => item.id === id);
    if (itemIndex === -1) {
        return res.status(404).json({ error: "Item not found", id });
    }
    items.splice(itemIndex, 1);
    return res.sendStatus(204);
});

app.listen(port, () => console.log(`Listening on port ${port}`));
