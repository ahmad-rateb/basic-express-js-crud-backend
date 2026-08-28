const fs = require("fs");
const mongoose = require("mongoose");
const express = require("express");

const app = express();
app.use(express.json());

const APP_PORT = process.env.APP_PORT;
const DB_URI = fs.readFileSync(process.env.DB_URI, "utf-8");

mongoose
    .connect(DB_URI)
    .then(() => console.log("Connected to DB"))
    .catch((err) => {
        console.log("Could not connect to DB: ", err);
        process.exit(1);
    });

mongoose.plugin((schema) => {
    schema.set("toJSON", {
        virtuals: true,
        transform: (doc, ret) => {
            delete ret._id;
            delete ret.__v;
            return ret;
        },
    });
});

const ItemSchema = new mongoose.Schema(
    {},
    { strict: false, versionKey: false },
);
const Item = mongoose.model("Item", ItemSchema);

function removeItemId(item) {
    delete item["id"];
    delete item["_id"];
}

function isEmptyItem(item) {
    removeItemId(item);
    const numKeys = Object.keys(item).length;
    return numKeys === 0;
}

function anyEmptyItem(items) {
    for (const item of items) {
        if (isEmptyItem(item)) {
            return true;
        }
    }
    return false;
}

app.get("/items", async (req, res) => {
    const items = await Item.find({}, { __v: 0 });
    return res.status(200).json(items);
});

app.get("/items/:id", async (req, res) => {
    const { id } = req.params;
    const item = await Item.findById(id, { __v: 0 });
    if (item) {
        return res.status(200).json(item);
    }
    return res.status(404).json({ error: "Item not found", id });
});

app.post("/items", async (req, res) => {
    if (Array.isArray(req.body) && !anyEmptyItem(req.body)) {
        const result = await Item.insertMany(req.body);
        return res.status(201).json(result);
    }
    if (!isEmptyItem(req.body)) {
        const result = await Item.insertOne(req.body);
        return res.status(201).json(result);
    }
    return res.status(400).json({ error: "Empty JSON object is not allowed" });
});

app.put("/items/:id", async (req, res) => {
    if (isEmptyItem(req.body)) {
        return res
            .status(400)
            .json({ error: "Empty JSON object is not allowed" });
    }
    const { id } = req.params;
    if (!(await Item.findById({ _id: id }))) {
        return res.status(404).json({ error: "Item not found", id });
    }
    const updatedItem = await Item.updateOne({ _id: id }, { $set: req.body });
    return res.status(200).json(updatedItem);
});

app.delete("/items", async (req, res) => {
    await Item.collection.drop();
    return res.sendStatus(204);
});

app.delete("/items/:id", async (req, res) => {
    const { id } = req.params;
    const result = await Item.deleteOne({ _id: id });
    if (result.deletedCount === 0) {
        return res.status(404).json({ error: "Item not found", id });
    }
    return res.sendStatus(204);
});

app.listen(APP_PORT, () => console.log(`Listening on port ${APP_PORT}`));
