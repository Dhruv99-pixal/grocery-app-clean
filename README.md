# Grocery System Setup Instructions

This project uses **Node.js**. The `package.json` file handles all dependencies automatically.

## How to install everything at once:

1. Open your terminal/command prompt in this folder.
2. Run the following command:
   ```bash
   npm install
   ```
   This will read the `package.json` file and download all the libraries listed below into a `node_modules` folder.

## Dependencies List (Reference)

If you were to install them manually, these are the packages included:

### Production Dependencies:
- **react** & **react-dom**: Frontend framework
- **express**: Backend server
- **sqlite3**: Database engine
- **lucide-react**: Icons
- **motion**: Animations
- **@google/genai**: Google AI SDK
- **cors**: Security middleware
- **dotenv**: Environment variable management
- **vite**: Build tool

### Development Tools:
- **typescript**: Programming language
- **tsx**: TypeScript execution for Node
- **tailwindcss**: Styling framework
- **@types/node** & **@types/express**: TypeScript definitions

## How to start the app:
After running `npm install`, start the app with:
```bash
npm run dev
```
Then open `http://localhost:3000` in your browser.
