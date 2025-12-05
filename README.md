# Easy Gemini SRT Translator

<div align="center">
  <img src="/public/favicon.svg" width="64" height="64" alt="Icon" />
  <h3>Easy Gemini SRT Translator</h3>
</div>

A modern, high-performance web application that uses Google's Gemini AI models to translate SRT subtitle.

### 🔗 [Try it Live: easy-gemini-srt-translator.netlify.app](https://easy-gemini-srt-translator.netlify.app)

## ✨ Key Features

-   **💾 Auto-Save & Resume**: Your progress is automatically saved to your browser. Close the tab or refresh without losing a single line.
-   **🚀 Smart Resume**: Automatically skips already translated parts if you restart a file, saving time and API tokens.
-   **🌗 Light / Dark Mode**: Beautiful, high-contrast interfaces for any lighting condition, with persistent preference saving.
-   **⚡ Blazing Fast**: Optimized for "Flash" models (Gemini 1.5 Flash) for rapid processing of large subtitle files.
-   **🌍 Auto-Language Detection**: Automatically detects your preferred target language from your browser settings.
-   **🔒 Privacy First**: Your API key is stored locally in your browser and never sent to any intermediate server.

## 🛠️ Tech Stack

-   **Frontend**: React 19, TypeScript, Vite
-   **Styling**: Tailwind CSS v4 (using the legacy-free `@theme` engine)
-   **AI Integration**: Google Generative AI SDK (`@google/genai`)
-   **Icons**: Lucide React

## 🚀 Getting Started

### Prerequisites

-   Node.js (v18 or higher recommended)
-   A Google Gemini API Key (get one [here](https://aistudio.google.com/app/api-keys))

### Installation

1.  **Clone the repository**
    ```bash
    git clone https://github.com/MAKROUNE/gemini-srt-translator.git
    cd gemini-srt-translator
    ```

2.  **Install dependencies**
    ```bash
    npm install
    ```

3.  **Run the development server**
    ```bash
    npm run dev
    ```

4.  **Open in Browser**
    Navigate to `http://localhost:3000` (or the port shown in your terminal).

## 📖 How to Use

1.  **Configure API Key**: Click the **Settings** (gear icon) button and paste your Gemini API Key. Click "Test" to verify it works.
2.  **Upload File**: Drag and drop your `.srt` file into the drop zone.
3.  **Select Options**: Choose your target language and AI model (Gemini 2.5 Flash is recommended for speed).
4.  **Start**: Click **Start Translation**.
5.  **Download**: Once finished, download your perfectly translated SRT file.

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## 📄 License

This project is open source and available under the [MIT License](LICENSE).
