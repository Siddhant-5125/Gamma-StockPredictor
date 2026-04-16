import React, { useEffect, useRef } from "react";
import gsap from "gsap";
import ScrollTrigger from "gsap/ScrollTrigger";
import { stocksdata } from "../../data/herodata.js";
import { Link } from 'react-router-dom';
gsap.registerPlugin(ScrollTrigger);


const UIDetails = () => {
  const strip1 = useRef(null);
  const strip2 = useRef(null);
  const strip3 = useRef(null);

  useEffect(() => {
    const strips = [
      { ref: strip1, y: -200 },
      { ref: strip2, y: 200 },
      { ref: strip3, y: -150 }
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

  const random8Stocks1 = [...stocksdata]
    .sort(() => Math.random() - 0.5)
    .slice(0, 5);

  const random8Stocks2 = [...stocksdata]
    .sort(() => Math.random() - 0.5)
    .slice(0, 5);

  const random8Stocks3 = [...stocksdata]
    .sort(() => Math.random() - 0.5)
    .slice(0, 5);

  return (
    <div className="relative z-10 h-screen w-full">
      <div className="text-white w-full h-screen flex flex-col items-center p-10">
        <video
          className="w-full h-full object-cover"
          autoPlay
          muted
          loop
          playsInline
        >
          <source src="/gamma.mp4" type="video/mp4" />
          Your browser does not support the video tag.
        </video>
      </div>

      <div className="w-full flex items-center justify-center overflow-hidden h-screen bg-black p-15">
        <div className="w-1/2">
          <section className="w-full min-h-screen bg-black flex items-center">
            <div className="w-full mx-auto px-6 md:px-10 py-16">
              {/* Title */}
              <h1 className="text-white text-6xl font-semibold syne">
                Gamma AI Prediction
              </h1>

              {/* Description */}
              <p className="mt-6 max-w-3xl text-gray-300 text-lg md:text-xl leading-relaxed poppins">
                AI Prediction Window Which Gives You A Powerful Way To Forecast
                Market Direction Using AI-driven Signals. Filter by confidence level,
                timeframe, trend strength, volume, and more — all in one clean view.
              </p>

              {/* CTA Button */}
              <div className="mt-10">
                <Link
                  to="/predictions" // change this route
                  className="inline-flex items-center justify-center px-8 py-3 rounded-full border border-white/30 text-white font-medium text-lg hover:border-white/60 transition"
                >
                  Test Prediction
                </Link>
              </div>
            </div>
          </section>
        </div>

        <div className="w-1/2 flex items-center gap-5">

          <div
            ref={strip1}
            className="space-y-3 relative top-85">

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
            className="space-y-3 relative -top-100 ">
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
            className="space-y-3 relative top-100 ">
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
        </div>
      </div>

      <div className="w-full flex items-center justify-center bg-black px-6 md:px-20 py-16 overflow-hidden">
        <section className="w-full max-w-7xl">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* LEFT CARD */}
            <div className="relative rounded-[28px] border border-white/15 bg-gradient-to-b from-white/[0.06] to-transparent p-10 overflow-hidden">
              <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(255,255,255,0.10),transparent_55%)]" />

              <h2 className="text-white text-5xl font-semibold tracking-tight">
                Gamma Powered MCP
              </h2>

              <p className="mt-4 text-white/70 text-base leading-relaxed max-w-xl">
                Built for fast stock Q&A using MCP. Claude connects with Gamma’s
                market data to fetch real-time insights, summarize charts, and answer
                queries like{" "}
                <span className="text-white/90">“Why is this stock moving?”</span>,
                <span className="text-white/90"> “Support & resistance?”</span>, or{" "}
                <span className="text-white/90">“What’s the sentiment?”</span>.
                Perfect for traders who want clean answers backed by data.
              </p>

              <div className="mt-7">
                <Link
                  to="/mcp-claude"
                  className="inline-flex items-center justify-center rounded-full border border-white/20 px-8 py-3 text-white font-medium hover:border-white/40 transition"
                >
                  Test MCP
                </Link>
              </div>

              <div className="mt-10 flex justify-center">
                <div className="w-full max-w-[520px] rounded-2xl overflow-hidden border border-white/10 bg-white/[0.03] shadow-[0_20px_80px_rgba(0,0,0,0.6)]">
                  <img
                    src="/images/mcp.png"
                    alt="MCP Claude Preview"
                    className="w-full h-auto object-cover"
                  />
                </div>
              </div>
            </div>

            {/* RIGHT CARD */}
            <div className="relative rounded-[28px] border border-white/15 bg-gradient-to-b from-white/[0.06] to-transparent p-10 overflow-hidden">
              <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(255,255,255,0.10),transparent_55%)]" />

              <h2 className="text-white text-5xl font-semibold tracking-tight">
                Market News Analysis
              </h2>

              <p className="mt-4 text-white/70 text-base leading-relaxed max-w-xl">
                Stay ahead with AI-powered market news analysis. This widget tracks
                breaking headlines, summarizes key events, and highlights what matters
                most — earnings surprises, macro shifts, sector momentum, and
                sentiment changes — so you always see the most relevant market
                signals.
              </p>

              <div className="mt-7">
                <Link
                  to="/market"
                  className="inline-flex items-center justify-center rounded-full border border-white/20 px-8 py-3 text-white font-medium hover:border-white/40 transition"
                >
                  Test Analysis
                </Link>
              </div>

              <div className="mt-10 flex justify-center">
                <div className="w-full max-w-[520px] rounded-2xl overflow-hidden border border-white/10 bg-white/[0.03] shadow-[0_20px_80px_rgba(0,0,0,0.6)]">
                  <img
                    src="/images/newsanalysis.png"
                    alt="Market News Preview"
                    className="w-full h-auto object-cover"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>


      <div className="w-full min-h-screen flex items-center justify-center bg-black px-6 md:px-20 py-16 overflow-hidden">
        <div className="w-full max-w-7xl mx-auto">
          {/* TOP HEADING */}
          <div className="text-center">
            <h1 className="text-white text-6xl font-semibold tracking-tight syne">
              Analyze any chart on the web
            </h1>

            <p className="mt-4 text-white/70 text-lg poppins">
              Gamma Chrome Extension lets you scan any candlestick chart and get
              instant AI analysis — directly on the page.
            </p>
          </div>

          {/* CARDS */}
          <div className="mt-14 grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* LEFT CARD */}
            <div className="relative rounded-[28px] border border-white/15 bg-gradient-to-b from-white/[0.06] to-transparent p-10 overflow-hidden">
              {/* Glow */}
              <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(255,255,255,0.10),transparent_55%)]" />

              {/* Image */}
              <div className="w-full rounded-2xl overflow-hidden border border-white/10 bg-white/[0.03] shadow-[0_20px_80px_rgba(0,0,0,0.6)]">
                <img
                  src="/images/ext1.png"
                  alt="Gamma Extension Preview"
                  className="w-full h-[320px] md:h-[360px] object-cover"
                />
              </div>

              {/* Text */}
              <h2 className="mt-8 text-white text-3xl md:text-4xl font-semibold syne">
                Gamma Chrome Extension
              </h2>

              <p className="mt-3 text-white/70 text-base leading-relaxed max-w-xl poppins">
                Hover any candlestick chart on TradingView, broker platforms, or
                finance websites and let Gamma instantly read the pattern,
                momentum, trend strength, and key levels — without switching tabs.
              </p>

              {/* Button */}
              <div className="mt-6">
                <Link
                  to="/extension"
                  className="inline-flex items-center justify-center rounded-xl bg-white/10 px-6 py-3 text-white font-medium hover:bg-white/15 transition"
                >
                  Get extension
                </Link>
              </div>
            </div>

            {/* RIGHT CARD */}
            <div className="relative rounded-[28px] border border-white/15 bg-gradient-to-b from-white/[0.06] to-transparent p-10 overflow-hidden">
              {/* Glow */}
              <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(255,255,255,0.10),transparent_55%)]" />

              {/* Image */}
              <div className="w-full rounded-2xl overflow-hidden border border-white/10 bg-white/[0.03] shadow-[0_20px_80px_rgba(0,0,0,0.6)]">
                <img
                  src="/images/ext2.png"
                  alt="Candlestick AI Analysis Preview"
                  className="w-full h-[320px] md:h-[360px] object-cover"
                />
              </div>

              {/* Text */}
              <h2 className="mt-8 text-white text-3xl md:text-4xl font-semibold syne">
                Instant Candle Breakdown
              </h2>

              <p className="mt-3 text-white/70 text-base leading-relaxed max-w-xl poppins">
                Click “Analyze” to get a clean summary: bullish/bearish bias,
                support & resistance zones, entry/exit ideas, risk notes, and
                confidence — powered by Gamma AI.
              </p>

              {/* Button */}
              <div className="mt-6">
                <Link
                  to="/extension#how-it-works"
                  className="inline-flex items-center justify-center rounded-xl bg-white/10 px-6 py-3 text-white font-medium hover:bg-white/15 transition"
                >
                  Learn more
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>



      <footer className="w-full bg-black ">
        <div className="w-full ">
          {/* Outer rounded container */}
          <div className="relative overflow-hidden px-12 py-12">
            {/* Soft glow */}
            <div className="pointer-events-none absolute inset-0 " />

            {/* Main Grid */}
            <div className="relative grid grid-cols-3">
              {/* Column 1: Logo + Text */}
              <div>
                <div className="relative text-white font-semibold text-xl tracking-wide syne">
                  <img src='/logos/gamma.png' className="absolute scale-80 rotate-10 opacity-30 -top-8 -left-3" />
                  GAMMA
                </div>
                <p className="urbanist-semibold mt-8 text-white/60 text-sm leading-relaxed max-w-xs">
                  Empowering your financial future with AI predictions, market
                  insights, and smart analysis tools.
                </p>

                <p className="mt-5 text-white poppins text-sm">All rights reserved@Gamma2025</p>
              </div>

              {/* Column 2: Links */}
              <div className="md:pl-10">
                <h4 className="urbanist-semibold text-white font-semibold text-sm tracking-wider uppercase">
                  Company
                </h4>

                <div className="mt-4 space-y-3 text-white/60 text-sm poppins">
                  <Link to="/about" className="block hover:text-white transition">
                    About
                  </Link>
                  <Link to="/contact" className="block hover:text-white transition">
                    Contact
                  </Link>
                  <Link
                    to="/privacy-policy"
                    className="block hover:text-white transition"
                  >
                    Privacy Policy
                  </Link>
                </div>
              </div>

              {/* Column 3: Links */}
              <div>
                <h4 className="text-white font-semibold text-sm tracking-wider uppercase urbanist-semibold">
                  Resources
                </h4>

                <div className="mt-4 space-y-3 text-white/60 text-sm poppins">
                  <Link to="/faq" className="block hover:text-white transition">
                    FAQ
                  </Link>
                  <Link to="/blog" className="block hover:text-white transition">
                    Blog
                  </Link>
                  <Link
                    to="/terms"
                    className="block hover:text-white transition"
                  >
                    Terms of Service
                  </Link>
                </div>
              </div>
            </div>

            {/* Decorative right-side illustration (optional) */}
            <div className="z-10 pointer-events-none absolute -right-75 bottom-25 h-full w-[45%] hidden md:block opacity-80">
              <img
                src="/images/bse.png"
                alt="footer art"
                className="scale-80"
              />
            </div>

          </div>
        </div>
      </footer>
    </div>
  );
};

export default UIDetails;