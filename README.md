# CPSP Synopsis Bot

This is a local web application designed to automatically generate research synopses following the **College of Physicians and Surgeons Pakistan (CPSP)** 2024 format.

## How to Use

1.  **Open the App**:
    Go to the `cpsp-synopsis-bot` folder and double-click `index.html`. It will open in your web browser.

2.  **Enter API Key**:
    - Click the Settings icon (Gear) in the top right.
    - Enter your **Google Gemini API Key**.
    - If you don't have one, get it for free at [aistudio.google.com](https://aistudio.google.com/app/apikey).

3.  **Generate Synopsis**:
    - Type your research topic (e.g., "Iron Deficiency Anemia in Pregnancy").
    - Click **Generate**.
    - The AI will produce a formatted synopsis with Introduction, Objectives, Methodology, etc.

4.  **Export**:
    - You can edit the text directly on the page.
    - Click **Save PDF** to download it.

## Technical Details
- **Frontend**: HTML5, CSS3, Vanilla JavaScript
- **AI Model**: Google Gemini Flash (via API)
- **PDF Generation**: html2pdf.js

## Troubleshooting
- If nothing happens when you click Generate, check your internet connection and API Key.
- Ensure you are opening the file in a modern browser (Chrome, Edge, Firefox).
