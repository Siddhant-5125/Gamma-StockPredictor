import React from "react";

const SIGNALS = [
  "Strong Sell",
  "Sell",
  "Hold",
  "Buy",
  "Strong Buy",
];

function getSignalValue(signal) {
  // Map signal to a number (0 → 100)
  switch (signal) {
    case "Strong Sell":
      return 0;
    case "Sell":
      return 25;
    case "Hold":
      return 50;
    case "Buy":
      return 75;
    case "Strong Buy":
      return 100;
    default:
      return 50;
  }
}

function getSignalColor(signal) {
  switch (signal) {
    case "Strong Sell":
      return "text-red-500";
    case "Sell":
      return "text-red-400";
    case "Hold":
      return "text-gray-300";
    case "Buy":
      return "text-blue-400";
    case "Strong Buy":
      return "text-blue-500";
    default:
      return "text-gray-300";
  }
}

export default function SignalGauge({
  signal,
  counts,
}) {
  const value = getSignalValue(signal);

  // rotate needle from -90deg to +90deg
  const angle = (value / 100) * 180 - 90;

  const signalColor = getSignalColor(signal);

  return (
    <div className="w-full flex flex-col items-center justify-center bg-black text-white p-6 rounded-2xl">
      {/* Gauge Container */}
      <div className="relative w-[500px] h-[500px] top-10">
        {/* Semi-circle */}
      
        <div
          className="absolute inset-0 rounded-t-full"
          style={{
            background: "conic-gradient(from 180deg, #ff3b3b, #8b5cf6, #3b82f6)",
            clipPath: "inset(0 0 50% 0)", // show only top half
          }}
        />

        {/* Inner cut (makes it look like a ring) */}
        <div className="absolute left-1/2 top-1/2 w-[450px] h-[450px] -translate-x-1/2 -translate-y-1/2 bg-black rounded-t-full" />

        {/* Labels */}
        <p className="absolute -left-25 top-[125px] text-white text-md poppins">
          STRONG SELL
        </p>
        <p className="absolute left-[50px] top-[10px] text-white text-md poppins">
          SELL
        </p>
        <p className="absolute left-1/2 -top-10 -translate-x-1/2 text-white text-md poppins">
          HOLD
        </p>
        <p className="absolute right-[50px] top-[10px] text-white text-md poppins">
          Buy
        </p>
        <p className="absolute -right-25 top-[125px] text-white text-md poppins">
          Strong buy
        </p>

        {/* Needle */}
        <div className="absolute left-1/2 top-35 -translate-x-1/2">
          <div
            className="relative w-[4px] h-[140px] origin-bottom"
            style={{
              transform: `rotate(${angle}deg)`,
              transition: "transform 0.5s ease",
            }}
          >
            <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[3px] h-[110px] bg-white rounded-full" />
          </div>

          {/* Center dot */}
          <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-4 h-4 bg-white rounded-full" />
        </div>
      </div>


{/* 
      <div className="flex gap-10 mt-2 text-center">
        <div>
          <p className="text-gray-300 font-medium">Sell</p>
          <p className="text-red-400 text-xl font-bold">{counts.sell}</p>
        </div>

        <div>
          <p className="text-gray-300 font-medium">Neutral</p>
          <p className="text-gray-300 text-xl font-bold">{counts.neutral}</p>
        </div>

        <div>
          <p className="text-gray-300 font-medium">Buy</p>
          <p className="text-blue-400 text-xl font-bold">{counts.buy}</p>
        </div>
      </div> */}
    </div>
  );
}