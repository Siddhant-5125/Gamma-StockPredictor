export function getEMA(prices: number[], period: number ): number[]{
    const k = 2/(period+1)
    //for 1st ema we will use 20days sma
    const ema: number[] = [] 
    let sum=0
    for(let i=0;i<period;i++){
        sum+=prices[i] ?? 0
    }
    let sma=sum/period
    ema.push(sma)
    for(let i=period;i<prices.length;i++){
        const currentEma = ((prices[i] ?? 0)-sma)*k + sma
        ema.push(currentEma)
        sma=currentEma
    }
    return ema
}