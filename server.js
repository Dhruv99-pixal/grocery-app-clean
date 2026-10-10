import express from "express";
import sqlite3pkg from "sqlite3";
const sqlite3 = sqlite3pkg;
import path from "path";
import cors from "cors";
import { fileURLToPath } from "url";
import { app as electronApp } from "electron";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
    const app = express();
    const PORT = 3000;

    app.use(cors());
    app.use(express.json());

    // Database path - works both in dev and packaged
    const isPackaged = __dirname.includes("app.asar");
    const dbPath = isPackaged
    ? path.join(electronApp.getPath("userData"), "grocery.db")
    : path.join(process.cwd(), "grocery.db");

    const db = new sqlite3.Database(dbPath, (err) => {
        if (err) console.error("Database opening error:", err);
        else console.log("Connected to SQLite database at:", dbPath);
    });

    // Create Tables
    db.serialize(() => {
        db.run(`
      CREATE TABLE IF NOT EXISTS products (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        category TEXT,
        price REAL NOT NULL,
        stock INTEGER NOT NULL,
        unit TEXT DEFAULT 'pcs',
        gst_percent REAL DEFAULT 0
      )
    `);
        db.run(`
      CREATE TABLE IF NOT EXISTS bills (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        customer_name TEXT,
        subtotal REAL DEFAULT 0,
        total_gst REAL DEFAULT 0,
        total_amount REAL NOT NULL,
        date DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);
        db.run(`
      CREATE TABLE IF NOT EXISTS bill_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        bill_id INTEGER,
        product_id INTEGER,
        product_name TEXT,
        quantity INTEGER,
        price REAL,
        gst_percent REAL DEFAULT 0,
        gst_amount REAL DEFAULT 0,
        subtotal REAL,
        FOREIGN KEY(bill_id) REFERENCES bills(id)
      )
    `);
        db.run("ALTER TABLE products ADD COLUMN gst_percent REAL DEFAULT 0", () => {});
        db.run("ALTER TABLE bills ADD COLUMN subtotal REAL DEFAULT 0", () => {});
        db.run("ALTER TABLE bills ADD COLUMN total_gst REAL DEFAULT 0", () => {});
        db.run("ALTER TABLE bill_items ADD COLUMN gst_percent REAL DEFAULT 0", () => {});
        db.run("ALTER TABLE bill_items ADD COLUMN gst_amount REAL DEFAULT 0", () => {});
    });

    // Products
    app.get("/api/products", (req, res) => {
        db.all("SELECT * FROM products", [], (err, rows) => {
            if (err) return res.status(500).json({ error: err.message });
            res.json(rows);
        });
    });

    app.post("/api/products", (req, res) => {
        const { name, category, price, stock, unit, gst_percent } = req.body;
        db.run(
            "INSERT INTO products (name, category, price, stock, unit, gst_percent) VALUES (?, ?, ?, ?, ?, ?)",
            [name, category, price, stock, unit, gst_percent || 0],
            function (err) {
                if (err) return res.status(500).json({ error: err.message });
                res.json({ id: this.lastID });
            }
        );
    });

    app.put("/api/products/:id", (req, res) => {
        const { name, category, price, stock, unit, gst_percent } = req.body;
        db.run(
            "UPDATE products SET name = ?, category = ?, price = ?, stock = ?, unit = ?, gst_percent = ? WHERE id = ?",
            [name, category, price, stock, unit, gst_percent || 0, req.params.id],
            function (err) {
                if (err) return res.status(500).json({ error: err.message });
                res.json({ updated: this.changes });
            }
        );
    });

    app.post("/api/products/bulk", (req, res) => {
        const { products } = req.body;
        if (!Array.isArray(products)) return res.status(400).json({ error: "Products must be an array" });
        db.serialize(() => {
            db.run("BEGIN TRANSACTION");
            const stmt = db.prepare(
                "INSERT INTO products (name, category, price, stock, unit, gst_percent) VALUES (?, ?, ?, ?, ?, ?)"
            );
            products.forEach((p) => {
                stmt.run(p.name, p.category, p.price, p.stock, p.unit || "pcs", p.gst_percent || 0);
            });
            stmt.finalize((err) => {
                if (err) {
                    db.run("ROLLBACK");
                    return res.status(500).json({ error: err.message });
                }
                db.run("COMMIT");
                res.json({ success: true, count: products.length });
            });
        });
    });

    app.delete("/api/products/:id", (req, res) => {
        db.run("DELETE FROM products WHERE id = ?", [req.params.id], function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ deleted: this.changes });
        });
    });

    app.patch("/api/products/:id/stock", (req, res) => {
        const { stock } = req.body;
        db.run("UPDATE products SET stock = ? WHERE id = ?", [stock, req.params.id], function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ updated: this.changes });
        });
    });

    // Billing
    app.post("/api/bills", (req, res) => {
        const { customer_name, subtotal, total_gst, total_amount, items } = req.body;
        db.serialize(() => {
            db.run("BEGIN TRANSACTION");
            db.run(
                "INSERT INTO bills (customer_name, subtotal, total_gst, total_amount) VALUES (?, ?, ?, ?)",
                [customer_name, subtotal || 0, total_gst || 0, total_amount],
                function (err) {
                    if (err) {
                        db.run("ROLLBACK");
                        return res.status(500).json({ error: err.message });
                    }
                    const billId = this.lastID;
                    const stmt = db.prepare(
                        "INSERT INTO bill_items (bill_id, product_id, product_name, quantity, price, gst_percent, gst_amount, subtotal) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
                    );
                    items.forEach((item) => {
                        const itemSubtotal = item.quantity * item.price;
                        const itemGstAmount = (itemSubtotal * (item.gst_percent || 0)) / 100;
                        const itemTotal = itemSubtotal + itemGstAmount;
                        stmt.run(billId, item.id, item.name, item.quantity, item.price, item.gst_percent || 0, itemGstAmount, itemTotal);
                        db.run("UPDATE products SET stock = stock - ? WHERE id = ?", [item.quantity, item.id]);
                    });
                    stmt.finalize((err) => {
                        if (err) {
                            db.run("ROLLBACK");
                            return res.status(500).json({ error: err.message });
                        }
                        db.run("COMMIT");
                        res.json({ billId });
                    });
                }
            );
        });
    });

    app.get("/api/reports/sales", (req, res) => {
        db.all(
            "SELECT DATE(date) as sale_date, SUM(total_amount) as total FROM bills GROUP BY DATE(date) ORDER BY date DESC",
            [],
            (err, rows) => {
                if (err) return res.status(500).json({ error: err.message });
                res.json(rows);
            }
        );
    });

    app.get("/api/reports/daily", (req, res) => {
        const { date } = req.query;
        if (!date) return res.status(400).json({ error: "Date is required" });
        const report = { totalSales: 0, billCount: 0, topProducts: [] };
        db.get(
            "SELECT SUM(total_amount) as total, COUNT(*) as count FROM bills WHERE DATE(date) = ?",
            [date],
            (err, row) => {
                if (err) return res.status(500).json({ error: err.message });
                report.totalSales = row.total || 0;
                report.billCount = row.count || 0;
                db.all(
                    "SELECT product_name as name, SUM(quantity) as totalQuantity FROM bill_items JOIN bills ON bill_items.bill_id = bills.id WHERE DATE(bills.date) = ? GROUP BY product_id ORDER BY totalQuantity DESC LIMIT 5",
                    [date],
                    (err, rows) => {
                        if (err) return res.status(500).json({ error: err.message });
                        report.topProducts = rows;
                        res.json(report);
                    }
                );
            }
        );
    });

    app.get("/api/bills", (req, res) => {
        const { startDate, endDate } = req.query;
        let query = "SELECT * FROM bills";
        const params = [];
        if (startDate && endDate) {
            query += " WHERE DATE(date) BETWEEN ? AND ?";
            params.push(startDate, endDate);
        } else if (startDate) {
            query += " WHERE DATE(date) >= ?";
            params.push(startDate);
        } else if (endDate) {
            query += " WHERE DATE(date) <= ?";
            params.push(endDate);
        }
        query += " ORDER BY date DESC";
        db.all(query, params, (err, rows) => {
            if (err) return res.status(500).json({ error: err.message });
            res.json(rows);
        });
    });

    app.get("/api/bills/:id/items", (req, res) => {
        db.all("SELECT * FROM bill_items WHERE bill_id = ?", [req.params.id], (err, rows) => {
            if (err) return res.status(500).json({ error: err.message });
            res.json(rows);
        });
    });

    app.put("/api/bills/:id", (req, res) => {
        const { customer_name, total_amount, items } = req.body;
        const billId = req.params.id;
        db.serialize(() => {
            db.run("BEGIN TRANSACTION");
            db.all("SELECT product_id, quantity FROM bill_items WHERE bill_id = ?", [billId], (err, oldItems) => {
                if (err) {
                    db.run("ROLLBACK");
                    return res.status(500).json({ error: err.message });
                }
                const restoreStmt = db.prepare("UPDATE products SET stock = stock + ? WHERE id = ?");
                oldItems.forEach((item) => { restoreStmt.run(item.quantity, item.product_id); });
                restoreStmt.finalize();
                db.run("DELETE FROM bill_items WHERE bill_id = ?", [billId], (err) => {
                    if (err) {
                        db.run("ROLLBACK");
                        return res.status(500).json({ error: err.message });
                    }
                    db.run(
                        "UPDATE bills SET customer_name = ?, total_amount = ? WHERE id = ?",
                        [customer_name, total_amount, billId],
                        (err) => {
                            if (err) {
                                db.run("ROLLBACK");
                                return res.status(500).json({ error: err.message });
                            }
                            const insertStmt = db.prepare(
                                "INSERT INTO bill_items (bill_id, product_id, product_name, quantity, price, subtotal) VALUES (?, ?, ?, ?, ?, ?)"
                            );
                            const deductStmt = db.prepare("UPDATE products SET stock = stock - ? WHERE id = ?");
                            items.forEach((item) => {
                                const productId = item.product_id || item.id;
                                insertStmt.run(billId, productId, item.product_name || item.name, item.quantity, item.price, item.quantity * item.price);
                                deductStmt.run(item.quantity, productId);
                            });
                            insertStmt.finalize();
                            deductStmt.finalize((err) => {
                                if (err) {
                                    db.run("ROLLBACK");
                                    return res.status(500).json({ error: err.message });
                                }
                                db.run("COMMIT");
                                res.json({ success: true });
                            });
                        }
                    );
                });
            });
        });
    });

    // Serve frontend
    if (!isPackaged) {
        // Development: use Vite dev server
        const { createServer: createViteServer } = await import("vite");
        const vite = await createViteServer({
            configFile: path.join(process.cwd(), "vite.config.ts"),
            root: process.cwd(),
            server: { middlewareMode: true },
            appType: "spa",
        });
        app.use(vite.middlewares);
    } else {
        // Production: serve built dist folder
        const distPath = path.join(process.resourcesPath, "app.asar.unpacked", "dist");
        console.log("Serving dist from:", distPath);
        app.use(express.static(distPath));
        app.get("*", (req, res) => {
            res.sendFile(path.join(distPath, "index.html"));
        });
    }

    app.listen(PORT, "0.0.0.0", () => {
        console.log(`Server running on http://localhost:${PORT}`);
    });
}

startServer();