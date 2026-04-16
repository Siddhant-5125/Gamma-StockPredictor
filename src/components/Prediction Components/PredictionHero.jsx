import React, { useState } from 'react'
import { MoveRight, Loader2, Search, ArrowUp, ChevronDown, ChevronUp } from "lucide-react";
import { useEffect, useRef } from 'react';
import { indianStocks } from "../../data/stocks.js";
import { stocksdata } from "../../data/herodata.js";
import gsap from "gsap";
import ScrollTrigger from "gsap/ScrollTrigger";


const API_BASE_URL = 'http://localhost:5000';

gsap.registerPlugin(ScrollTrigger);

const PredictionHero = ({ setPredictionData }) => {

  const textRef = useRef(null);
  const textRef1 = useRef(null);
  const buttonRef = useRef(null);
  const bgRef = useRef(null);
  const backRef = useRef(null);

  const strip1 = useRef(null);
  const strip2 = useRef(null);
  const strip3 = useRef(null);
  const strip4 = useRef(null);
  const strip5 = useRef(null);
  const strip6 = useRef(null);

  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const [hoveringText, setHoveringText] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStock, setSelectedStock] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [filteredStocks, setFilteredStocks] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);

  useEffect(() => {
    gsap.fromTo(
      textRef.current,
      {
        y: 60,
        opacity: 0,
      },
      {
        y: 0,
        opacity: 1,
        duration: 1.2,
        ease: 'power3.out',
      }
    );

    gsap.fromTo(
      buttonRef.current,
      {
        opacity: 0,
      },
      {
        opacity: 1,
        duration: 1.2,
        ease: 'power3.out',
        delay: 0.5,
      }
    );

    gsap.fromTo(
      bgRef.current,
      {
        scaleX: 0,
        transformOrigin: 'left center',
      },
      {
        scaleX: 1,
        duration: 0.8,
        ease: 'power3.out',
        delay: 1,
      }
    );

    gsap.fromTo(
      textRef1.current, {
      y: 5,
      opacity: 0
    },
      {
        y: 0,
        opacity: 1,
        duration: 1.2,
        ease: 'power3.out',
        delay: 1.5,
      }
    )

    gsap.fromTo(
      backRef.current,
      {
        opacity: 0,
      },
      {
        opacity: 1,
        duration: 1.5,
        ease: 'power3.out',
        delay: 1.8,
      }
    );

  }, []);

  // Filter stocks based on search query
  useEffect(() => {
    if (searchQuery.trim()) {
      const filtered = indianStocks.filter(stock =>
        stock.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        stock.ticker.toLowerCase().includes(searchQuery.toLowerCase()) ||
        stock.bseCode.includes(searchQuery)
      );
      setFilteredStocks(filtered);
      setShowSuggestions(true);
    } else {
      setFilteredStocks([]);
      setShowSuggestions(false);
    }
  }, [searchQuery]);

  useEffect(() => {
    const strips = [
      { ref: strip1, y: 120 }, // up small
      { ref: strip2, y: -260 },  // down small
      { ref: strip3, y: 140 },
      { ref: strip4, y: 220 },
      { ref: strip5, y: 150 },
      { ref: strip6, y: 250 },
    ];

    strips.forEach(({ ref, y }) => {
      gsap.fromTo(
        ref.current,
        { y: 0 },
        {
          y,
          ease: "none",
          scrollTrigger: {
            trigger: ref.current,
            start: "top bottom",
            end: "bottom top",
            scrub: true,
          },
        }
      );
    });

    return () => ScrollTrigger.getAll().forEach((t) => t.kill());
  }, []);


  const handleStockSelect = async (stock) => {
    setSelectedStock(stock);
    setSearchQuery(stock.name);
    setShowSuggestions(false);

    // Auto-submit prediction request
    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/analyze`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          bse_code: stock.bseCode,
          days: 25
        })
      });

      if (!response.ok) {
        throw new Error(`Failed to fetch prediction: ${response.statusText}`);
      }

      const data = await response.json();
      setPredictionData(data);
    } catch (err) {
      setError(err.message || 'Failed to fetch prediction. Please try again.');
      console.error('Prediction error:', err);
    } finally {
      setLoading(false);
    }
  };


  const random8Stocks1 = [...stocksdata]
    .sort(() => Math.random() - 0.5)
    .slice(0, 5);

  const random8Stocks2 = [...stocksdata]
    .sort(() => Math.random() - 0.5)
    .slice(0, 5);

  const random8Stocks3 = [...stocksdata]
    .sort(() => Math.random() - 0.5)
    .slice(0, 5);

  const random8Stocks4 = [...stocksdata]
    .sort(() => Math.random() - 0.5)
    .slice(0, 5);

  const random8Stocks5 = [...stocksdata]
    .sort(() => Math.random() - 0.5)
    .slice(0, 5);

  const random8Stocks6 = [...stocksdata]
    .sort(() => Math.random() - 0.5)
    .slice(0, 5);

  return (
    // <div className='relative z-10 w-full h-screen flex flex-col justify-start items-center bg-black'>

    <div className='relative z-10 w-full min-h-screen flex flex-col items-center bg-black overflow-x-hidden'>

      <div className="absolute z-10 px-5 flex items-end justify-center gap-4 bottom-0 h-[900px] overflow-hidden">

        <div 
        ref={strip1}
        className="space-y-3 relative top-35 ">
          {random8Stocks1.map((stock, index) => {
            const isUp = stock.trend === "up";
            const gradientClass = isUp
              ? "bg-gradient-to-t from-green-500/20 via-green-500/10 to-transparent"
              : "bg-gradient-to-t from-red-500/20 via-red-500/10 to-transparent";
            const strokeColor = isUp ? "#22c55e" : "#ef4444";

            return (
              <div
                key={`${stock.ticker}-${index}`}
                className={`flex flex-col gap-2 rounded-xl border-2 border-white/20 p-6 ${gradientClass}`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <img
                      src={stock.logo}
                      alt={stock.name}
                      className="h-6 w-6 object-contain"
                    />
                    <div className="text-sm text-white syne">{stock.ticker}</div>
                  </div>

                  <div className="h-10 w-24 rounded-lg p-1">
                    <svg
                      viewBox="0 0 100 40"
                      className="h-full w-full"
                      preserveAspectRatio="none"
                    >
                      <polyline
                        fill="none"
                        stroke={strokeColor}
                        strokeWidth="2"
                        points={stock.sparkline
                          .map((val, i, arr) => {
                            const x = (i / (arr.length - 1)) * 100;

                            const max = Math.max(...arr);
                            const min = Math.min(...arr);

                            const y =
                              max === min
                                ? 20
                                : 40 - ((val - min) / (max - min)) * 40;

                            return `${x},${y}`;
                          })
                          .join(" ")}
                      />
                    </svg>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <div className="text-white urbanist text-sm">{stock.name}</div>

                  <div className="flex items-center gap-2">
                    <p
                      className={`text-sm font-semibold ${isUp ? "text-green-400" : "text-red-400"
                        }`}
                    >
                      {stock.changePercent > 0 ? "+" : ""}
                      {stock.changePercent}%
                    </p>
                    <p className="text-xs text-white/50">
                      {isUp ? "Bullish" : "Bearish"}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}

        </div>

        <div 
        ref={strip2}
        className="space-y-3 relative top-100 ">
          {random8Stocks2.map((stock, index) => {
            const isUp = stock.trend === "up";
            const gradientClass = isUp
              ? "bg-gradient-to-t from-green-500/20 via-green-500/10 to-transparent"
              : "bg-gradient-to-t from-red-500/20 via-red-500/10 to-transparent";
            const strokeColor = isUp ? "#22c55e" : "#ef4444";

            return (
              <div
                key={`${stock.ticker}-${index}`}
                className={`flex flex-col gap-2 rounded-xl border-2 border-white/20 p-6 ${gradientClass}`}
              >

                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <img
                      src={stock.logo}
                      alt={stock.name}
                      className="h-6 w-6 object-contain"
                    />
                    <div className="text-sm text-white syne">{stock.ticker}</div>
                  </div>

                  <div className="h-10 w-24 rounded-lg p-1">
                    <svg
                      viewBox="0 0 100 40"
                      className="h-full w-full"
                      preserveAspectRatio="none"
                    >
                      <polyline
                        fill="none"
                        stroke={strokeColor}
                        strokeWidth="2"
                        points={stock.sparkline
                          .map((val, i, arr) => {
                            const x = (i / (arr.length - 1)) * 100;

                            const max = Math.max(...arr);
                            const min = Math.min(...arr);

                            const y =
                              max === min
                                ? 20
                                : 40 - ((val - min) / (max - min)) * 40;

                            return `${x},${y}`;
                          })
                          .join(" ")}
                      />
                    </svg>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <div className="text-white urbanist text-sm">{stock.name}</div>

                  <div className="flex items-center gap-2">
                    <p
                      className={`text-sm font-semibold ${isUp ? "text-green-400" : "text-red-400"
                        }`}
                    >
                      {stock.changePercent > 0 ? "+" : ""}
                      {stock.changePercent}%
                    </p>
                    <p className="text-xs text-white/50">
                      {isUp ? "Bullish" : "Bearish"}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}

        </div>

        <div 
        ref={strip3}
        className="space-y-3 relative top-115 ">
          {random8Stocks3.map((stock, index) => {
            const isUp = stock.trend === "up";
            const gradientClass = isUp
              ? "bg-gradient-to-t from-green-500/20 via-green-500/10 to-transparent"
              : "bg-gradient-to-t from-red-500/20 via-red-500/10 to-transparent";
            const strokeColor = isUp ? "#22c55e" : "#ef4444";

            return (
              <div
                key={`${stock.ticker}-${index}`}
                className={`flex flex-col gap-2 rounded-xl border-2 border-white/20 p-6 ${gradientClass}`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <img
                      src={stock.logo}
                      alt={stock.name}
                      className="h-6 w-6 object-contain"
                    />
                    <div className="text-sm text-white syne">{stock.ticker}</div>
                  </div>

                  <div className="h-10 w-24 rounded-lg p-1">
                    <svg
                      viewBox="0 0 100 40"
                      className="h-full w-full"
                      preserveAspectRatio="none"
                    >
                      <polyline
                        fill="none"
                        stroke={strokeColor}
                        strokeWidth="2"
                        points={stock.sparkline
                          .map((val, i, arr) => {
                            const x = (i / (arr.length - 1)) * 100;

                            const max = Math.max(...arr);
                            const min = Math.min(...arr);

                            const y =
                              max === min
                                ? 20
                                : 40 - ((val - min) / (max - min)) * 40;

                            return `${x},${y}`;
                          })
                          .join(" ")}
                      />
                    </svg>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <div className="text-white urbanist text-sm">{stock.name}</div>

                  <div className="flex items-center gap-2">
                    <p
                      className={`text-sm font-semibold ${isUp ? "text-green-400" : "text-red-400"
                        }`}
                    >
                      {stock.changePercent > 0 ? "+" : ""}
                      {stock.changePercent}%
                    </p>
                    <p className="text-xs text-white/50">
                      {isUp ? "Bullish" : "Bearish"}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}

        </div>

        <div 
        ref={strip4}
        className="space-y-3 relative top-85">
          {random8Stocks4.map((stock, index) => {
            const isUp = stock.trend === "up";
            const gradientClass = isUp
              ? "bg-gradient-to-t from-green-500/20 via-green-500/10 to-transparent"
              : "bg-gradient-to-t from-red-500/20 via-red-500/10 to-transparent";
            const strokeColor = isUp ? "#22c55e" : "#ef4444";

            return (
              <div
                key={`${stock.ticker}-${index}`}
                className={`flex flex-col gap-2 rounded-xl border-2 border-white/20 p-6 ${gradientClass}`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <img
                      src={stock.logo}
                      alt={stock.name}
                      className="h-6 w-6 object-contain"
                    />
                    <div className="text-sm text-white syne">{stock.ticker}</div>
                  </div>

                  <div className="h-10 w-24 rounded-lg p-1">
                    <svg
                      viewBox="0 0 100 40"
                      className="h-full w-full"
                      preserveAspectRatio="none"
                    >
                      <polyline
                        fill="none"
                        stroke={strokeColor}
                        strokeWidth="2"
                        points={stock.sparkline
                          .map((val, i, arr) => {
                            const x = (i / (arr.length - 1)) * 100;

                            const max = Math.max(...arr);
                            const min = Math.min(...arr);

                            const y =
                              max === min
                                ? 20
                                : 40 - ((val - min) / (max - min)) * 40;

                            return `${x},${y}`;
                          })
                          .join(" ")}
                      />
                    </svg>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <div className="text-white urbanist text-sm">{stock.name}</div>

                  <div className="flex items-center gap-2">
                    <p
                      className={`text-sm font-semibold ${isUp ? "text-green-400" : "text-red-400"
                        }`}
                    >
                      {stock.changePercent > 0 ? "+" : ""}
                      {stock.changePercent}%
                    </p>
                    <p className="text-xs text-white/50">
                      {isUp ? "Bullish" : "Bearish"}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}

        </div>

        <div 
        ref={strip5}
        className="space-y-3 relative top-95">
          {random8Stocks5.map((stock, index) => {
            const isUp = stock.trend === "up";
            const gradientClass = isUp
              ? "bg-gradient-to-t from-green-500/20 via-green-500/10 to-transparent"
              : "bg-gradient-to-t from-red-500/20 via-red-500/10 to-transparent";
            const strokeColor = isUp ? "#22c55e" : "#ef4444";

            return (
              <div
                key={`${stock.ticker}-${index}`}
                className={`flex flex-col gap-2 rounded-xl border-2 border-white/20 p-6 ${gradientClass}`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <img
                      src={stock.logo}
                      alt={stock.name}
                      className="h-6 w-6 object-contain"
                    />
                    <div className="text-sm text-white syne">{stock.ticker}</div>
                  </div>

                  <div className="h-10 w-24 rounded-lg p-1">
                    <svg
                      viewBox="0 0 100 40"
                      className="h-full w-full"
                      preserveAspectRatio="none"
                    >
                      <polyline
                        fill="none"
                        stroke={strokeColor}
                        strokeWidth="2"
                        points={stock.sparkline
                          .map((val, i, arr) => {
                            const x = (i / (arr.length - 1)) * 100;

                            const max = Math.max(...arr);
                            const min = Math.min(...arr);

                            const y =
                              max === min
                                ? 20
                                : 40 - ((val - min) / (max - min)) * 40;

                            return `${x},${y}`;
                          })
                          .join(" ")}
                      />
                    </svg>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <div className="text-white urbanist text-sm">{stock.name}</div>

                  <div className="flex items-center gap-2">
                    <p
                      className={`text-sm font-semibold ${isUp ? "text-green-400" : "text-red-400"
                        }`}
                    >
                      {stock.changePercent > 0 ? "+" : ""}
                      {stock.changePercent}%
                    </p>
                    <p className="text-xs text-white/50">
                      {isUp ? "Bullish" : "Bearish"}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}

        </div>

        <div 
        ref={strip6}
        className="space-y-3 relative top-25">
          {random8Stocks6.map((stock, index) => {
            const isUp = stock.trend === "up";
            const gradientClass = isUp
              ? "bg-gradient-to-t from-green-500/20 via-green-500/10 to-transparent"
              : "bg-gradient-to-t from-red-500/20 via-red-500/10 to-transparent";
            const strokeColor = isUp ? "#22c55e" : "#ef4444";

            return (
              <div
                key={`${stock.ticker}-${index}`}
                className={`flex flex-col gap-2 rounded-xl border-2 border-white/20 p-6 ${gradientClass}`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <img
                      src={stock.logo}
                      alt={stock.name}
                      className="h-6 w-6 object-contain"
                    />
                    <div className="text-sm text-white syne">{stock.ticker}</div>
                  </div>

                  <div className="h-10 w-24 rounded-lg p-1">
                    <svg
                      viewBox="0 0 100 40"
                      className="h-full w-full"
                      preserveAspectRatio="none"
                    >
                      <polyline
                        fill="none"
                        stroke={strokeColor}
                        strokeWidth="2"
                        points={stock.sparkline
                          .map((val, i, arr) => {
                            const x = (i / (arr.length - 1)) * 100;

                            const max = Math.max(...arr);
                            const min = Math.min(...arr);

                            const y =
                              max === min
                                ? 20
                                : 40 - ((val - min) / (max - min)) * 40;

                            return `${x},${y}`;
                          })
                          .join(" ")}
                      />
                    </svg>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <div className="text-white urbanist text-sm">{stock.name}</div>

                  <div className="flex items-center gap-2">
                    <p
                      className={`text-sm font-semibold ${isUp ? "text-green-400" : "text-red-400"
                        }`}
                    >
                      {stock.changePercent > 0 ? "+" : ""}
                      {stock.changePercent}%
                    </p>
                    <p className="text-xs text-white/50">
                      {isUp ? "Bullish" : "Bearish"}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}

        </div>

      </div>


      <div className='w-full flex justify-center items-center '>
        <div
          className="relative z-20 flex flex-col items-center justify-center gap-2 text-white mt-40">
          <div
            ref={textRef}
            className='syne text-5xl max-w-[1200px] text-center flex items-center gap-2'>
            <span>Know the Likely Move Before You</span>
            <span className="relative inline-block px-1 overflow-hidden rounded-xs">
              <span
                ref={bgRef}
                className="absolute inset-0 bg-gradient-to-r from-blue-700 via-blue-600 to-black"
              />

              <span className="relative z-10 text-white">
                Trade
              </span>
            </span>

          </div>

          <div
            ref={buttonRef}
            className='relative mt-10 w-[55%]'>
            <div className="relative">
              <Search className='absolute top-3 left-3 text-gray-400 w-5 h-5' />
              <input
                name='input-stock'
                type='text'
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder='Search Indian stocks (e.g., TCS, Infosys, Reliance)'
                className='py-2 px-10 rounded-md text-white border-2 w-full backdrop-blur-3xl bg-white/10 placeholder:text-gray-300 focus:outline-none focus:border-blue-500 transition-colors'
                disabled={loading}
              />
              {loading && (
                <Loader2 className='absolute top-2.5 right-3 animate-spin text-blue-400' />
              )}
            </div>


            {showSuggestions && filteredStocks.length > 0 && (
              <div className="absolute w-full mt-2 bg-gray-900 border border-gray-700 rounded-lg shadow-xl max-h-60 overflow-y-auto z-50">
                {filteredStocks.map((stock, index) => (
                  <button
                    key={index}
                    onClick={() => handleStockSelect(stock)}
                    className="w-full px-4 py-3 text-left hover:bg-gray-800 transition-colors border-b border-gray-800 last:border-b-0"
                  >
                    <div className="flex justify-between items-center">
                      <div>
                        <p className="text-white font-semibold">{stock.name}</p>
                        <p className="text-sm text-gray-400">{stock.ticker} • BSE: {stock.bseCode}</p>
                      </div>
                      <div className={`text-sm ${stock.trend === 'up' ? 'text-green-500' : 'text-red-500'}`}>
                        {stock.trend === 'up' ? '▲' : '▼'} {Math.abs(stock.changePercent)}%
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}


            {error && (
              <div className="mt-4 px-4 py-2 bg-red-500/10 border border-red-500 rounded-lg text-red-400 text-sm text-center">
                {error}
              </div>
            )}
          </div>

          <div ref={textRef1}>
            <div className='poppins text-center text-lg max-w-[700px] mt-4 text-gray-200/60'>
              Search and select an Indian stock to get an instant AI-powered prediction using technical analysis and market news sentiment.
            </div>
          </div>
        </div>
      </div>

    </div >
  )
}

export default PredictionHero




{/* <div className="w-full text-white flex flex-wrap items-center justify-between gap-6 ">
          {indianStocks.map((company, index) => {
            const radius = 100;
            const [opacity, setOpacity] = React.useState(0);
            const finalOpacity = hoveringText ? 0 : opacity;
            const isUp = company.trend === "up";

            return (
              <div
                key={index}
                className="
                  group relative
                  border-2 border-white
                  rounded-lg
                  px-2 py-2
                  flex items-center gap-2
                  backdrop-blur-md
                  bg-white/5
                  transition-all duration-300 ease-out
                  hover:-translate-y-2
                  hover:scale-105
                  hover:z-20
                "
                style={{
                  opacity: finalOpacity,
                }}
                ref={(el) => {
                  if (el) {
                    const dist = getDistance(el);
                    setOpacity(dist < radius ? 1 : 0);

                  }
                }}
              >

                <div
                  className={`
                    absolute 
                    inset-0
                    rounded-lg
                    opacity-0
                    group-hover:opacity-100
                    transition-opacity duration-300
                    ${isUp ? "bg-gradient-to-r from-green-700 via-green-600 to-black" : "bg-gradient-to-r from-red-700 via-red-600 to-black"}
                    `}
                />

                <img
                  src={company.logo}
                  alt={company.name}
                  className="w-5 h-5 object-contain relative z-10"
                />

                <div className="flex flex-col leading-tight relative z-10">
                  <span className="text-xs text-white/70">{company.ticker}</span>
                </div>


                <div className="w-20 h-8 relative z-10">
                  <Sparklines data={company.sparkline}>
                    <SparklinesLine
                      style={{
                        stroke: isUp ? "#22c55e" : "#ef4444",
                        strokeWidth: 2,
                        fill: "none",
                      }}
                    />
                  </Sparklines>
                </div>
              </div>
            );
          })}
        </div> */}