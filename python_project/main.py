import tkinter as tk
from tkinter import ttk, messagebox
import sqlite3
from datetime import datetime

# Database Setup
def init_db():
    conn = sqlite3.connect('grocery_shop.db')
    cursor = conn.cursor()
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS products (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            category TEXT,
            price REAL NOT NULL,
            stock INTEGER NOT NULL
        )
    ''')
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS sales (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            customer_name TEXT,
            total_amount REAL,
            date TEXT
        )
    ''')
    conn.commit()
    conn.close()

class GroceryApp:
    def __init__(self, root):
        self.root = root
        self.root.title("Grocery Shop Billing & Inventory")
        self.root.geometry("1000x700")
        
        # Variables
        self.prod_name = tk.StringVar()
        self.prod_cat = tk.StringVar()
        self.prod_price = tk.DoubleVar()
        self.prod_stock = tk.IntVar()
        self.search_var = tk.StringVar()
        
        self.cart = []
        self.total_bill = 0.0
        
        self.setup_ui()
        init_db()
        self.refresh_inventory()

    def setup_ui(self):
        # Title
        title = tk.Label(self.root, text="Grocery Management System", font=("Arial", 24, "bold"), bg="navy", fg="white", pady=10)
        title.pack(fill=tk.X)

        # Main Frames
        main_frame = tk.Frame(self.root, padx=20, pady=20)
        main_frame.pack(fill=tk.BOTH, expand=True)

        # Left Frame: Inventory Management
        left_frame = tk.LabelFrame(main_frame, text="Inventory Management", font=("Arial", 12, "bold"), padx=10, pady=10)
        left_frame.place(x=0, y=0, width=450, height=600)

        tk.Label(left_frame, text="Product Name:").grid(row=0, column=0, sticky="w", pady=5)
        tk.Entry(left_frame, textvariable=self.prod_name).grid(row=0, column=1, pady=5)

        tk.Label(left_frame, text="Category:").grid(row=1, column=0, sticky="w", pady=5)
        tk.Entry(left_frame, textvariable=self.prod_cat).grid(row=1, column=1, pady=5)

        tk.Label(left_frame, text="Price:").grid(row=2, column=0, sticky="w", pady=5)
        tk.Entry(left_frame, textvariable=self.prod_price).grid(row=2, column=1, pady=5)

        tk.Label(left_frame, text="Stock:").grid(row=3, column=0, sticky="w", pady=5)
        tk.Entry(left_frame, textvariable=self.prod_stock).grid(row=3, column=1, pady=5)

        btn_frame = tk.Frame(left_frame)
        btn_frame.grid(row=4, column=0, columnspan=2, pady=10)

        tk.Button(btn_frame, text="Add", command=self.add_product, width=10, bg="green", fg="white").pack(side=tk.LEFT, padx=5)
        tk.Button(btn_frame, text="Update", command=self.update_product, width=10, bg="orange").pack(side=tk.LEFT, padx=5)
        tk.Button(btn_frame, text="Delete", command=self.delete_product, width=10, bg="red", fg="white").pack(side=tk.LEFT, padx=5)

        # Inventory Table
        self.tree = ttk.Treeview(left_frame, columns=("ID", "Name", "Price", "Stock"), show="headings")
        self.tree.heading("ID", text="ID")
        self.tree.heading("Name", text="Name")
        self.tree.heading("Price", text="Price")
        self.tree.heading("Stock", text="Stock")
        self.tree.column("ID", width=50)
        self.tree.column("Name", width=150)
        self.tree.column("Price", width=80)
        self.tree.column("Stock", width=80)
        self.tree.grid(row=5, column=0, columnspan=2, pady=10)
        self.tree.bind("<<TreeviewSelect>>", self.get_cursor)

        # Right Frame: Billing
        right_frame = tk.LabelFrame(main_frame, text="Billing System", font=("Arial", 12, "bold"), padx=10, pady=10)
        right_frame.place(x=470, y=0, width=480, height=600)

        tk.Label(right_frame, text="Search Product:").grid(row=0, column=0, sticky="w")
        tk.Entry(right_frame, textvariable=self.search_var).grid(row=0, column=1)
        tk.Button(right_frame, text="Search", command=self.search_product).grid(row=0, column=2, padx=5)

        self.bill_area = tk.Text(right_frame, font=("Courier", 10))
        self.bill_area.grid(row=1, column=0, columnspan=3, pady=10, sticky="nsew")

        self.total_label = tk.Label(right_frame, text="Total: ₹ 0.00", font=("Arial", 14, "bold"))
        self.total_label.grid(row=2, column=0, columnspan=3, pady=5)

        tk.Button(right_frame, text="Add to Bill", command=self.add_to_bill, bg="blue", fg="white", width=15).grid(row=3, column=0, pady=5)
        tk.Button(right_frame, text="Generate Bill", command=self.generate_bill, bg="gold", width=15).grid(row=3, column=1, pady=5)
        tk.Button(right_frame, text="Clear", command=self.clear_bill, width=15).grid(row=3, column=2, pady=5)

    def add_product(self):
        if self.prod_name.get() == "":
            messagebox.showerror("Error", "Product Name is required")
            return
        conn = sqlite3.connect('grocery_shop.db')
        cur = conn.cursor()
        cur.execute("INSERT INTO products (name, category, price, stock) VALUES (?,?,?,?)",
                    (self.prod_name.get(), self.prod_cat.get(), self.prod_price.get(), self.prod_stock.get()))
        conn.commit()
        conn.close()
        self.refresh_inventory()
        messagebox.showinfo("Success", "Product Added")

    def refresh_inventory(self):
        conn = sqlite3.connect('grocery_shop.db')
        cur = conn.cursor()
        cur.execute("SELECT id, name, price, stock FROM products")
        rows = cur.fetchall()
        self.tree.delete(*self.tree.get_children())
        for row in rows:
            self.tree.insert('', tk.END, values=row)
        conn.close()

    def get_cursor(self, ev):
        cursor_row = self.tree.focus()
        contents = self.tree.item(cursor_row)
        row = contents['values']
        if row:
            self.prod_name.set(row[1])
            self.prod_price.set(row[2])
            self.prod_stock.set(row[3])

    def update_product(self):
        # Logic to update based on selected ID
        pass

    def delete_product(self):
        cursor_row = self.tree.focus()
        contents = self.tree.item(cursor_row)
        row = contents['values']
        if not row:
            messagebox.showerror("Error", "Please select a product from the list to delete")
            return
        
        confirm = messagebox.askyesno("Confirm", f"Are you sure you want to delete '{row[1]}'?")
        if confirm:
            try:
                conn = sqlite3.connect('grocery_shop.db')
                cur = conn.cursor()
                cur.execute("DELETE FROM products WHERE id=?", (row[0],))
                conn.commit()
                conn.close()
                self.refresh_inventory()
                # Clear entry fields after deletion
                self.prod_name.set("")
                self.prod_cat.set("")
                self.prod_price.set(0.0)
                self.prod_stock.set(0)
                messagebox.showinfo("Success", "Product deleted successfully")
            except Exception as e:
                messagebox.showerror("Error", f"Error during deletion: {str(e)}")

    def search_product(self):
        # Logic to search in inventory
        pass

    def add_to_bill(self):
        # Logic to add selected item to cart
        pass

    def generate_bill(self):
        # Logic to calculate total, deduct stock, and save to DB
        pass

    def clear_bill(self):
        self.bill_area.delete('1.0', tk.END)
        self.total_bill = 0
        self.total_label.config(text="Total: ₹ 0.00")

if __name__ == "__main__":
    root = tk.Tk()
    obj = GroceryApp(root)
    root.mainloop()
