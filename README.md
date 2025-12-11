# Mortality Rate Risk Calculator

A statistical risk analysis engine that calculates a "Risk Profile" based on historical police interaction data from 2015. This application uses the Google Gemini API to process demographic inputs against a known dataset to generate probabilistic risk assessments.

> **⚠️ DISCLAIMER:** This application is for **educational and demonstration purposes only**. The data is based on a specific historical snapshot (2015 US Police Killings dataset) and uses a naive probabilistic model. It should not be used for real-world safety planning or official statistical reporting.

## 📊 Methodology

The application operates as a backend statistical engine using the following logic:

### The Dataset
- **Source:** 2015 US Police Killings Data (~467 records).
- **Key Trends Observed:** High frequency in major metros; demographic disparities in age and gender.

### Calculation Logic
The engine calculates a raw risk score using a probabilistic formula with **Laplace Smoothing** (+1 to all counts) to ensure risk is never zero for rare profiles.

```math
Risk Score = (P(Age) \times P(Gender) \times P(Race) \times P(Location)) \times TotalRecords \times 2.4
```

### Risk Levels
- **Low:** Score < 0.05
- **Medium:** Score 0.05 - 0.10
- **High:** Score > 0.10

## 🛠 Tech Stack

- **Frontend:** React (v19), TypeScript
- **Styling:** Tailwind CSS
- **AI/Backend Logic:** Google Gemini API (`@google/genai` SDK)
- **Model:** `gemini-2.5-flash` (Optimized for speed and statistical reasoning)

## 🚀 Features

- **Demographic Inputs:** Analysis based on Gender, Race/Ethnicity, Age, State, and City.
- **Risk Visualization:** Returns a Risk Level (Low/Medium/High) and a Confidence Level based on sample size.
- **Predictive Details:**
  - Likely Cause of Death (e.g., Gunshot, Taser).
  - Likely Armed Status.
  - Probable Law Enforcement Agencies involved.
- **Safety Recommendations:** Generates 3-5 context-aware cautionary steps for the specific profile.

## 📦 Setup & Usage

### Prerequisites
- A Google Cloud Project with the Gemini API enabled.
- A valid API Key.

### Environment Variables
This project uses `process.env.API_KEY` to securely access the Gemini API.

**Local Development:**
Ensure your environment is configured with the key. If using a build tool like Vite/Webpack, you may need to configure a `.env` file (e.g., `API_KEY=your_key_here`).

> **Security Note:** The API key is accessed via `process.env`. Do not hardcode your key directly into `index.tsx`.

## 📝 License

This project is open source and available under the MIT License.
