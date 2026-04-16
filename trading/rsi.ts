export function getRSI14(prices: number[]): number[] {
    const rsi: number[] = []
    for (let i = 14; i < prices.length; i++) {
        let gain = 0
        let loss = 0
        for (let j = i - 14; j < i; j++) {
            const change = prices[j + 1] - prices[j]
            if (change > 0) {
                gain += change
            }
            else {
                loss -= change
            }
        }
        const avgGain = gain / 14
        const avgLoss = loss / 14
        const rs = avgLoss === 0 ? 100 : avgGain / avgLoss
        const currentRsi = 100 - (100 / (1 + rs))
        rsi.push(currentRsi)
    }
    return rsi
}