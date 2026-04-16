import React, { useEffect, useRef } from 'react';
import { TrendingUp, TrendingDown, AlertCircle, Calendar, BarChart3, Newspaper, Info, Target, X } from 'lucide-react';
import gsap from 'gsap';
import SignalGauge from '../SignalGauge';

const PredictionResults = ({ data, onClose, inline = false }) => {
  const resultsRef = useRef(null);

  useEffect(() => {
    if (inline && resultsRef.current) {
      // Scroll to results smoothly
      resultsRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });

      // Animate results appearing
      gsap.fromTo(
        resultsRef.current,
        { opacity: 0, y: 50 },
        { opacity: 1, y: 0, duration: 0.8, ease: 'power3.out' }
      );
    }
  }, [inline]);

  if (!data) return null;

  const {
    company_name,
    symbol,
    bse_code,
    yahoo_symbol,
    direction_prediction,
    fused_signal,
    sentiment_analysis,
    reasoning,
    announcements,
    analysis_metadata
  } = data;

  const isPredictionIncrease = direction_prediction.prediction === "Increase";
  const signalColor = {
    BUY: 'text-green-500',
    SELL: 'text-red-500',
    HOLD: 'text-yellow-500'
  }[fused_signal.signal] || 'text-gray-500';

  const signalBgColor = {
    BUY: 'bg-green-500/20 border-green-500/50',
    SELL: 'bg-red-500/20 border-red-500/50',
    HOLD: 'bg-yellow-500/20 border-yellow-500/50'
  }[fused_signal.signal] || 'bg-gray-500/20 border-gray-500/50';

  const signalGradient = {
    BUY: 'from-green-900/40 to-green-800/20',
    SELL: 'from-red-900/40 to-red-800/20',
    HOLD: 'from-yellow-900/40 to-yellow-800/20'
  }[fused_signal.signal] || 'from-gray-900/40 to-gray-800/20';

  const sentimentColor = sentiment_analysis.sentiment_score > 0 ? 'text-green-500' :
    sentiment_analysis.sentiment_score < 0 ? 'text-red-500' : 'text-yellow-500';


  return (

    <div ref={resultsRef} className="w-full h-screen">

 
      <div className="w-full bg-black ">
        <div className={`flex items-center justify-center rounded-t-3xl`}>
          <div className="w-[90%] flex items-center justify-between flex-wrap gap-4 mt-16">
            <div >
              <h2 className="text-4xl font-bold text-white mb-2">{company_name}</h2>

              <div className="flex items-center gap-4 text-gray-300 px-2 py-1 mt-5 poppins text-xl">
                <span >{symbol}</span>
                <span className="text-gray-500">•</span>
                <span >BSE: {bse_code}</span>
                <span className="text-gray-500">•</span>
                <span >Yahoo: {yahoo_symbol}</span>
              </div>
            </div>

            <div className={`rounded-2xl backdrop-blur-sm`}>
              <div className="flex items-center gap-3">
                <p className={`text-3xl font-bold ${signalColor} mb-1`}>{fused_signal.signal}</p>
                <div className='h-12 w-1 bg-white'></div>
                <div className='flex flex-col items-center'>
                  <p className=" text-gray-400 text-md">Trading Signal</p>
                  <p className={`text-xs text-gray-400 ${signalColor}`}>{fused_signal.strength} Strength</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="w-full flex gap-6 items-start mt-20">

          {/* LEFT */}
          <div className="w-1/2 flex flex-col items-center rounded-xl">
            <div className="syne text-2xl text-white py-3">
              Technical Analysis
            </div>

            {/* Scroll container */}
            <div className="relative w-full flex flex-col items-center overflow-y-auto h-[600px] px-2">
              <div className='aboslute'>
                <SignalGauge
                  signal={fused_signal.signal}
                  counts={{ sell: 3, neutral: 9, buy: 14 }}
                />
              </div>

              <p className="absolute top-100 text-center max-w-2xl text-white leading-relaxed text-base">{reasoning.technical_explanation}</p>
              {/* NORMAL FLOW CONTENT (no absolute) */}
              <div className="w-full flex flex-col items-center text-white mt-8 pb-10">

                {/* Confidence */}
                <div className="w-[80%] flex flex-col gap-3">
                  <div className="flex justify-center items-center gap-5">
                    <span className="text-xl poppins text-white">Confidence Level</span>
                    <span className="w-5 h-0.5 bg-white"></span>
                    <span className="text-xl poppins text-white">
                      {(direction_prediction.confidence * 100).toFixed(2)}%
                    </span>
                  </div>

                  <div className="bg-gray-200 rounded-full h-4 overflow-hidden border">
                    <div
                      className={`h-full transition-all duration-1000 ${isPredictionIncrease
                        ? "bg-gradient-to-r from-[#2a7a02] to-[#5cfc0c]"
                        : "bg-gradient-to-r from-red-600 to-red-400"
                        }`}
                      style={{ width: `${direction_prediction.confidence * 100}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-5 px-8">
                    <div className="text-white text-xl poppins">Price Prediction</div>
                    <span
                      className={`text-xl poppins ${isPredictionIncrease ? "text-green-400" : "text-red-400"
                        }`}
                    >
                      {direction_prediction.prediction}
                    </span>
                  </div>
                </div>

                {/* Sentiment */}
                <div className="w-[80%] mt-10 flex flex-col gap-3">
                  <div className="flex justify-between items-center gap-5">
                    <div className="text-green-500 text-lg poppins">
                      {(sentiment_analysis.positive_ratio * 100).toFixed(0)}%
                    </div>
                    <div className="text-yellow-500 text-lg poppins">
                      {(sentiment_analysis.neutral_ratio * 100).toFixed(0)}%
                    </div>
                    <div className="text-red-500 text-lg poppins">
                      {(sentiment_analysis.negative_ratio * 100).toFixed(0)}%
                    </div>
                  </div>

                  <div className="bg-gray-200 rounded-full h-4 overflow-hidden border flex">
                    <div
                      className="bg-green-600 h-full"
                      style={{ width: `${sentiment_analysis.positive_ratio * 100}%` }}
                    />
                    <div
                      className="bg-yellow-500 h-full"
                      style={{ width: `${sentiment_analysis.neutral_ratio * 100}%` }}
                    />
                    <div
                      className="bg-red-800 h-full"
                      style={{ width: `${sentiment_analysis.negative_ratio * 100}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between poppins mt-4">
                    <div className="text-white text-sm ml-5">
                      Market Sentiment (
                      <span className="text-sm font-bold text-blue-400">
                        {sentiment_analysis.news_analyzed}
                      </span>
                      )
                    </div>

                    <span
                      className={`text-sm mr-10 ${isPredictionIncrease ? "text-green-400" : "text-red-400"
                        }`}
                    >
                      {sentiment_analysis.sentiment_score.toFixed(4)}
                    </span>

                    <span className={`text-sm font-bold mr-20 ${sentimentColor}`}>
                      {sentiment_analysis.overall_sentiment}
                    </span>
                  </div>
                </div>

                {/* Factors */}
                <div className="text-xl poppins flex items-center gap-3 mb-2 mt-16">
                  <Info className="w-5 h-5 text-blue-400" />
                  Top Contributing Factors
                </div>

                {reasoning.top_contributing_factors.map((factor, index) => (
                  <div
                    key={index}
                    className="w-[80%] rounded-xl p-5 transition-all hover:shadow-lg hover:shadow-blue-500/10"
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="text-2xl font-bold text-blue-400">
                              #{index + 1}
                            </span>
                            <span className="text-xl font-bold text-white">
                              {factor.name}
                            </span>
                          </div>
                          <p className="text-sm text-gray-400">{factor.description}</p>
                        </div>
                      </div>
                    </div>

                    <div className="mt-4">
                      <div className="flex justify-between items-center mb-2">
                        <span className="text-xs text-gray-400 font-semibold">
                          Importance
                        </span>
                        <span className="text-lg font-bold text-blue-400">
                          {factor.importance.toFixed(1)}%
                        </span>
                      </div>

                      <div className="bg-gray-900 rounded-full h-3 overflow-hidden border border-gray-700">
                        <div
                          className="h-full bg-gradient-to-r from-blue-600 to-blue-400 transition-all duration-1000"
                          style={{ width: `${Math.min(factor.importance, 100)}%` }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* RIGHT */}
          <div className="w-1/2 flex flex-col items-end">
            {announcements && announcements.length > 0 && (
              <div className="p-6 w-[90%] rounded-xl h-[650px] overflow-y-auto">
                <div className="flex items-center gap-3 mb-6">
                  <div className="poppins flex flex-col w-full">
                    <h3 className="text-xl font-semibold text-white">
                      {company_name} Top Stories
                    </h3>
                    <p className="text-sm mt-0.5 text-gray-400">
                      Latest {announcements.length} Corporate Updates
                    </p>
                  </div>
                </div>

                <div className="space-y-3">
                  {announcements.map((announcement, index) => (
                    <div key={index} className="p-5 transition-all border-b border-gray-700">
                      <div className="flex justify-between items-start gap-4 mb-3">
                        <div className="flex items-start gap-3 flex-1">
                          <span className="text-2xl font-bold text-gray-600">
                            #{index + 1}
                          </span>

                          <div className="flex-1 mt-0.5">
                            <div className="flex items-center gap-2">
                              <span className="text-sm text-gray-400 font-semibold">
                                {announcement.date}
                              </span>
                              <span className="text-gray-600">•</span>
                              <span className="text-sm text-blue-400 font-semibold">
                                {announcement.category}
                              </span>
                            </div>
                            <p className="text-white text-base leading-relaxed mb-3">
                              {announcement.headline}
                            </p>
                          </div>
                        </div>

                        <span
                          className={`px-3 py-1.5 rounded-full text-sm font-bold whitespace-nowrap ${announcement.sentiment === "Positive"
                            ? "bg-green-500/20 text-green-400 border border-green-500/50"
                            : announcement.sentiment === "Negative"
                              ? "bg-red-500/20 text-red-400 border border-red-500/50"
                              : "bg-gray-500/20 text-gray-400 border border-gray-500/50"
                            }`}
                        >
                          {announcement.sentiment}
                        </span>
                      </div>

                      {announcement.link && (
                        <a
                          href={announcement.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 text-sm text-indigo-400 hover:text-indigo-300 font-semibold transition-colors"
                        >
                          View Official Document
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

      </div>


    </div>
    
  );
};

export default PredictionResults;