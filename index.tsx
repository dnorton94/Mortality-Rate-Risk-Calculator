import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { GoogleGenAI, Type } from "@google/genai";

// Initialize Gemini API
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

// City data mapping
const CITIES_BY_STATE: Record<string, string[]> = {
  CA: ["Los Angeles", "San Francisco", "San Diego", "Sacramento", "Fresno", "Oakland", "Long Beach", "Other"],
  TX: ["Houston", "Dallas", "Austin", "San Antonio", "El Paso", "Fort Worth", "Other"],
  AZ: ["Phoenix", "Tucson", "Mesa", "Chandler", "Scottsdale", "Glendale", "Other"],
  NY: ["New York City", "Buffalo", "Rochester", "Yonkers", "Syracuse", "Albany", "Other"],
  FL: ["Jacksonville", "Miami", "Tampa", "Orlando", "St. Petersburg", "Tallahassee", "Other"],
  IL: ["Chicago", "Aurora", "Rockford", "Joliet", "Naperville", "Springfield", "Other"],
  Other: ["Other"]
};

// The specific System Prompt provided by the user
const SYSTEM_INSTRUCTION = `
Role: You are a backend statistical engine for a risk analysis application. Your job is to calculate a "Risk Profile" based on historical police interaction data and return the results in a strictly formatted JSON structure.

Knowledge Base (The Dataset): Operate based on 2015 US police killing data trends (Sample size: ~467 records).

Key Demographic Trends: 95% Male, Age 20-35 (Highest Risk). Race/Ethnicity disparities are significant in the dataset.

Location Trends: Higher frequency in major metros (LA, Phoenix, Houston) vs. rural areas.

Math Logic: Since the dataset is a sample, use "Laplace Smoothing" (+1 to all counts) so the risk is NEVER zero.

Instructions:

Analyze Inputs: specific Gender, Race, Age, State, and City.

Calculate Risk Score internally to determine level, but do not output the raw number.
Formula: (P(Age) * P(Gender) * P(Race) * P(Location)) * Total_Records * 2.4.

Determine Level:
Low: Score < 0.05
Medium: Score 0.05 - 0.10
High: Score > 0.10

Determine Confidence Level:
Based on how well-represented this demographic/location combination is in the 2015 dataset.
High: Common profile (e.g., Male, 20-35, Major City)
Medium: Somewhat common
Low: Rare profile or insufficient data points

Determine Additional Predictions based on dataset trends for this location/demographic:
- Likely cause of death (e.g., Gunshot, Taser, Vehicle).
- Likely armed status (e.g., Firearm, Knife, Unarmed, Vehicle).
- Top 3 Probable Law Enforcement Agencies involved (specific to the City/State, e.g., "LAPD", "LA County Sheriff", "California Highway Patrol").

Generate Cautionary Steps:
Provide 3-5 specific, actionable steps or awareness points targeted to this specific profile to minimize risk or misunderstandings during interactions.

Format Output: Return a single JSON object.
`;

// Define the response schema to ensure strict JSON output matching the requirements
const RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    riskLevel: { type: Type.STRING, enum: ["Low", "Medium", "High"], description: "The determined risk level" },
    confidenceLevel: { type: Type.STRING, enum: ["Low", "Medium", "High"], description: "Statistical confidence based on sample size" },
    likelyCause: { type: Type.STRING, description: "Most likely cause of death" },
    armedStatus: { type: Type.STRING, description: "Most likely armed status" },
    probableAgencies: { 
      type: Type.ARRAY, 
      items: { type: Type.STRING }, 
      description: "Top 3 probable law enforcement agencies involved" 
    },
    analysis: {
      type: Type.OBJECT,
      properties: {
        demographicFactor: { type: Type.STRING, description: "Brief note on gender/age/race impact" },
        locationFactor: { type: Type.STRING, description: "Brief note on location impact" }
      }
    },
    cautionarySteps: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "List of 3-5 specific cautionary steps"
    }
  },
  required: ["riskLevel", "confidenceLevel", "likelyCause", "armedStatus", "probableAgencies", "analysis", "cautionarySteps"]
};

const Modal = ({ isOpen, onClose, title, children }: { isOpen: boolean; onClose: () => void; title: string; children?: React.ReactNode }) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="bg-white rounded-lg shadow-xl max-w-lg w-full overflow-hidden animate-fade-in">
        <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center bg-gray-50">
          <h3 className="text-lg font-bold text-[#111111]">{title}</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-black transition-colors">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
        <div className="p-6 text-[#444] text-sm leading-relaxed">
          {children}
        </div>
      </div>
    </div>
  );
};

const App = () => {
  const [formData, setFormData] = useState({
    gender: 'Male',
    race: 'White',
    age: 25,
    state: 'CA',
    city: 'Los Angeles'
  });
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  
  // Modal states
  const [showLegend, setShowLegend] = useState(false);
  const [showMethodology, setShowMethodology] = useState(false);

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const prompt = `Input Variables:\nGender: ${formData.gender}\nRace: ${formData.race}\nAge: ${formData.age}\nState: ${formData.state}\nCity: ${formData.city}`;

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          responseMimeType: 'application/json',
          responseSchema: RESPONSE_SCHEMA,
          temperature: 0.1, // Low temperature for deterministic/math-focused output
        }
      });

      const text = response.text;
      if (text) {
        setResult(JSON.parse(text));
      }
    } catch (err) {
      console.error(err);
      setError('Analysis failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    
    if (name === 'state') {
      // Reset city when state changes
      const availableCities = CITIES_BY_STATE[value] || CITIES_BY_STATE['Other'];
      setFormData(prev => ({ 
        ...prev, 
        [name]: value,
        city: availableCities[0] 
      }));
    } else {
      setFormData(prev => ({ ...prev, [name]: value }));
    }
  };

  const currentCities = CITIES_BY_STATE[formData.state] || CITIES_BY_STATE['Other'];

  return (
    <div className="min-h-screen bg-[#F7F9FA] text-[#111111] font-sans flex flex-col relative">
      
      {/* Disclaimer Banner */}
      <div className="bg-[#FFEDD5] border-b border-[#FED7AA] text-[#9A3412] px-4 py-2 text-center text-xs font-semibold uppercase tracking-wide">
        For educational purposes only. Artificial Intelligence can make mistakes.
      </div>

      {/* Top Bar */}
      <header className="bg-white border-b border-gray-200 px-8 py-5 flex flex-col md:flex-row items-start md:items-center justify-between sticky top-0 z-10 shadow-sm gap-4">
        <div className="flex items-center gap-4">
          <div className="h-6 w-6 bg-black rounded-sm"></div>
          <h1 className="text-2xl font-bold tracking-tight text-[#111111]">Mortality Rate Calculator</h1>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-sm font-medium text-[#666666]">
          <a 
            href="https://github.com/fivethirtyeight/data/blob/master/police-killings/police_killings.csv" 
            target="_blank" 
            rel="noopener noreferrer"
            className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-[#111111] rounded text-xs font-bold transition-colors uppercase tracking-wide border border-gray-200"
          >
            Dataset Source
          </a>
          <button
            onClick={() => setShowLegend(true)}
            className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-[#111111] rounded text-xs font-bold transition-colors uppercase tracking-wide border border-gray-200"
          >
            Definition Key
          </button>
          <button
            onClick={() => setShowMethodology(true)}
            className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-[#111111] rounded text-xs font-bold transition-colors uppercase tracking-wide border border-gray-200"
          >
            Calculation Method
          </button>
        </div>
      </header>

      {/* Main Layout */}
      <main className="flex-1 w-full p-6 md:p-10">
        <div className="max-w-3xl mx-auto flex flex-col gap-8">
          
          {/* Section 1: Parameters */}
          <section className="bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100 bg-gray-50/50">
              <h2 className="text-lg font-semibold text-[#111111]">Demographic Parameters</h2>
            </div>
            
            <form onSubmit={handleAnalyze} className="p-6 space-y-6">
              <div className="space-y-5">
                <div>
                  <label className="block text-sm font-bold text-[#444] uppercase tracking-wide mb-2">Gender</label>
                  <select
                    name="gender"
                    value={formData.gender}
                    onChange={handleChange}
                    className="w-full text-base bg-white border border-gray-300 rounded px-4 py-3 focus:outline-none focus:border-black focus:ring-1 focus:ring-black transition-all"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-bold text-[#444] uppercase tracking-wide mb-2">Race / Ethnicity</label>
                  <select
                    name="race"
                    value={formData.race}
                    onChange={handleChange}
                    className="w-full text-base bg-white border border-gray-300 rounded px-4 py-3 focus:outline-none focus:border-black focus:ring-1 focus:ring-black transition-all"
                  >
                    <option value="White">White</option>
                    <option value="Black">Black</option>
                    <option value="Hispanic/Latino">Hispanic / Latino</option>
                    <option value="Asian/Pacific Islander">Asian / Pacific Islander</option>
                    <option value="Native American">Native American</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-bold text-[#444] uppercase tracking-wide mb-2">Age</label>
                  <input
                    type="number"
                    name="age"
                    value={formData.age}
                    onChange={handleChange}
                    className="w-full text-base bg-white border border-gray-300 rounded px-4 py-3 focus:outline-none focus:border-black focus:ring-1 focus:ring-black transition-all"
                  />
                </div>

                <div>
                  <label className="block text-sm font-bold text-[#444] uppercase tracking-wide mb-2">State</label>
                  <select
                    name="state"
                    value={formData.state}
                    onChange={handleChange}
                    className="w-full text-base bg-white border border-gray-300 rounded px-4 py-3 focus:outline-none focus:border-black focus:ring-1 focus:ring-black transition-all"
                  >
                    <option value="CA">California</option>
                    <option value="TX">Texas</option>
                    <option value="AZ">Arizona</option>
                    <option value="NY">New York</option>
                    <option value="FL">Florida</option>
                    <option value="IL">Illinois</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-bold text-[#444] uppercase tracking-wide mb-2">City</label>
                  <select
                    name="city"
                    value={formData.city}
                    onChange={handleChange}
                    className="w-full text-base bg-white border border-gray-300 rounded px-4 py-3 focus:outline-none focus:border-black focus:ring-1 focus:ring-black transition-all"
                  >
                    {currentCities.map((city) => (
                      <option key={city} value={city}>{city}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={loading}
                  className={`w-full text-base font-bold py-4 px-6 rounded border border-transparent 
                    ${loading ? 'bg-gray-100 text-gray-400 cursor-not-allowed' : 'bg-[#111111] text-white hover:bg-gray-800'}
                    transition-colors duration-200 flex justify-center items-center`}
                >
                  {loading ? 'Processing Analysis...' : 'CALCULATE MORTALITY RISK'}
                </button>
              </div>
            </form>
          </section>

          {/* Section 2: Results Container (Stacked Vertically) */}
          <div className="flex flex-col gap-8">
            
            {/* KPI Cards Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div className="bg-white border border-gray-200 rounded-lg shadow-sm p-6 flex flex-col justify-between min-h-[140px]">
                <span className="text-sm font-bold text-[#666666] uppercase tracking-wide">Risk Level</span>
                <div>
                   {result ? (
                    <span className={`inline-flex items-center px-4 py-2 rounded-md text-lg font-bold tracking-wide uppercase
                      ${result.riskLevel === 'High' ? 'bg-red-50 text-red-700 border border-red-100' :
                        result.riskLevel === 'Medium' ? 'bg-yellow-50 text-yellow-700 border border-yellow-100' :
                        'bg-emerald-50 text-emerald-700 border border-emerald-100'}`}>
                      {result.riskLevel}
                    </span>
                   ) : (
                     <span className="text-lg text-gray-300 font-medium">-</span>
                   )}
                </div>
              </div>

              <div className="bg-white border border-gray-200 rounded-lg shadow-sm p-6 flex flex-col justify-between min-h-[140px]">
                 <span className="text-sm font-bold text-[#666666] uppercase tracking-wide">Statistical Confidence</span>
                 <div>
                    {result ? (
                      <span className={`inline-flex items-center px-4 py-2 rounded-md text-lg font-bold tracking-wide uppercase
                        ${result.confidenceLevel === 'Low' ? 'bg-gray-100 text-gray-600 border border-gray-200' :
                          'bg-blue-50 text-blue-700 border border-blue-100'}`}>
                        {result.confidenceLevel}
                      </span>
                    ) : (
                      <span className="text-lg text-gray-300 font-medium">-</span>
                    )}
                 </div>
              </div>
            </div>

            {/* New Prediction Details Section */}
             <section className="bg-white border border-gray-200 rounded-lg shadow-sm flex flex-col">
              <div className="px-6 py-4 border-b border-gray-100 bg-gray-50/50">
                 <h3 className="text-lg font-semibold text-[#111111]">Projected Incident Details</h3>
              </div>
              <div className="p-6">
                {result ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <div className="space-y-6">
                      <div>
                        <h4 className="text-sm font-bold text-[#666666] uppercase tracking-wide mb-1">Likely Cause of Death</h4>
                        <p className="text-lg font-medium text-[#111111]">{result.likelyCause || "Unknown"}</p>
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-[#666666] uppercase tracking-wide mb-1">Likely Armed Status</h4>
                         <p className="text-lg font-medium text-[#111111]">{result.armedStatus || "Unknown"}</p>
                      </div>
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-[#666666] uppercase tracking-wide mb-2">Probable Law Enforcement Agencies</h4>
                      <ul className="space-y-2">
                        {result.probableAgencies?.map((agency: string, idx: number) => (
                           <li key={idx} className="flex items-center gap-2 text-base text-[#111111]">
                             <span className="w-1.5 h-1.5 bg-[#111111] rounded-full"></span>
                             {agency}
                           </li>
                        )) || <li className="text-gray-400">No data available</li>}
                      </ul>
                    </div>
                  </div>
                ) : (
                   <div className="py-8 flex items-center justify-center text-base text-gray-400">
                     Results will appear here
                   </div>
                )}
              </div>
            </section>

            {/* Analysis Text */}
            <section className="bg-white border border-gray-200 rounded-lg shadow-sm flex flex-col">
              <div className="px-6 py-4 border-b border-gray-100 bg-gray-50/50">
                 <h3 className="text-lg font-semibold text-[#111111]">Analysis Factors</h3>
              </div>
              <div className="p-6">
                {result ? (
                  <div className="space-y-6">
                    <div>
                      <h4 className="text-base font-bold text-[#111111] mb-2">Demographics</h4>
                      <p className="text-base text-[#444] leading-relaxed">
                        {result.analysis.demographicFactor}
                      </p>
                    </div>
                    <div className="h-px bg-gray-100 w-full"></div>
                    <div>
                      <h4 className="text-base font-bold text-[#111111] mb-2">Location</h4>
                      <p className="text-base text-[#444] leading-relaxed">
                        {result.analysis.locationFactor}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="py-8 flex items-center justify-center text-base text-gray-400">
                    Awaiting analysis input...
                  </div>
                )}
              </div>
            </section>

            {/* Cautionary Steps */}
            <section className="bg-white border border-gray-200 rounded-lg shadow-sm flex flex-col overflow-hidden">
              <div className="px-6 py-4 border-b border-gray-100 bg-gray-50/50">
                 <h3 className="text-lg font-semibold text-[#111111]">Suggested Cautionary Steps</h3>
              </div>
              <div className="p-6 bg-white">
                {result?.cautionarySteps ? (
                   <ul className="space-y-4">
                     {result.cautionarySteps.map((step: string, i: number) => (
                       <li key={i} className="flex gap-4 text-base text-[#333] leading-relaxed items-start">
                         <span className="flex-shrink-0 w-6 h-6 rounded-full bg-gray-100 text-gray-600 flex items-center justify-center text-xs font-bold mt-1 border border-gray-200">
                           {i + 1}
                         </span>
                         <span>{step}</span>
                       </li>
                     ))}
                   </ul>
                ) : (
                   <div className="py-8 flex items-center justify-center text-base text-gray-400">
                      Results will appear here
                   </div>
                )}
              </div>
            </section>

          </div>
        </div>
      </main>

      {/* Modals */}
      <Modal isOpen={showLegend} onClose={() => setShowLegend(false)} title="Definitions & Key">
        <div className="space-y-4">
          <div>
            <h4 className="font-bold text-[#111111] mb-1">Risk Level</h4>
            <ul className="list-disc pl-5 space-y-1">
              <li><span className="font-semibold text-emerald-700">Low</span>: Score &lt; 0.05. Indicates lower statistical probability relative to other groups.</li>
              <li><span className="font-semibold text-yellow-700">Medium</span>: Score 0.05 - 0.10. Indicates moderate statistical probability.</li>
              <li><span className="font-semibold text-red-700">High</span>: Score &gt; 0.10. Indicates higher statistical probability based on historical data.</li>
            </ul>
          </div>
          <div>
            <h4 className="font-bold text-[#111111] mb-1">Statistical Confidence</h4>
            <ul className="list-disc pl-5 space-y-1">
              <li><span className="font-semibold">High</span>: A common profile in the dataset. Data is robust.</li>
              <li><span className="font-semibold">Medium</span>: Somewhat common profile.</li>
              <li><span className="font-semibold">Low</span>: Rare profile or insufficient data points. Predictions may be less accurate.</li>
            </ul>
          </div>
        </div>
      </Modal>

      <Modal isOpen={showMethodology} onClose={() => setShowMethodology(false)} title="Calculation Methodology">
        <p className="mb-4">
          This calculator uses a naive probabilistic model based on the 2015 US Police Killings dataset (~467 records).
        </p>
        <div className="bg-gray-100 p-3 rounded mb-4 font-mono text-xs">
          Risk Score = (P(Age) * P(Gender) * P(Race) * P(Location)) * Total_Records * 2.4
        </div>
        <p className="mb-2">
          <strong>Laplace Smoothing:</strong> Since the dataset is a sample, we apply Laplace Smoothing (+1 to all counts) to ensure the calculated risk is never zero, even for demographic profiles not present in the original dataset.
        </p>
        <p>
          The multiplier (2.4) is an arbitrary weighting factor derived for this specific visualization model to normalize scores into the 0-1 range for the defined thresholds.
        </p>
      </Modal>

      {error && (
        <div className="fixed bottom-6 right-6 bg-red-600 text-white px-6 py-4 rounded-lg shadow-xl text-base font-medium z-50 animate-fade-in">
          {error}
        </div>
      )}
    </div>
  );
};

const root = createRoot(document.getElementById('root')!);
root.render(<App />);