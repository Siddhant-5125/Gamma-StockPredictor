import { PrismaClient } from "../generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { getCurrentPrice } from "../market/stock.ts";

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL!,
});

export const prisma = new PrismaClient({
  adapter,
});

export async function calculateModelPNL(modelId: string){
    const positions = await prisma.positions.findMany({
        where: { modelId }
    });
    const pnlCalculations = await Promise.all(
        positions.map(async (position) => {
            const currentPrice = Number(await getCurrentPrice(position.symbol));
            return (currentPrice - position.averagePrice) * position.quantity;
        })
    );
    
    const totalPNL = pnlCalculations.reduce((sum, pnl) => sum + pnl, 0);
    return totalPNL;
}

export async function executeBuy(modelId: string, symbol: string, quantity: number){
    const currentPrice = Number(await getCurrentPrice(symbol));
    
    const totalCost = currentPrice * quantity;
    
    const existingPosition = await prisma.positions.findFirst({
        where: { modelId, symbol }
    })
    if(existingPosition){
        await prisma.positions.update({
            where: { id: existingPosition.id },
            data: {
                quantity: existingPosition.quantity + quantity,
                averagePrice: ((existingPosition.averagePrice * existingPosition.quantity) + totalCost) / (existingPosition.quantity + quantity)
            }
        });
    }
    else{
        await prisma.positions.create({
            data: {
                modelId,
                symbol,
                quantity,
                averagePrice: currentPrice
            }
        });
    }
    console.log(`Bought ${quantity} shares of ${symbol} at $${currentPrice} each, total cost $${totalCost}`);
}

export async function executeSell(modelId: string, symbol: string, quantity: number){
    const currentPrice = Number(await getCurrentPrice(symbol));
    
    const existingPosition = await prisma.positions.findFirst({
        where: { modelId, symbol }
    })
    if(!existingPosition || existingPosition.quantity < quantity){
        console.log(`Not enough shares to sell for ${symbol}`);
        return;
    }
    const totalProceeds = currentPrice * quantity;
    
    if(existingPosition.quantity === quantity){
        await prisma.positions.delete({
            where: { id: existingPosition.id }
        });
    }
    else{
        await prisma.positions.update({
            where: { id: existingPosition.id },
            data: {
                quantity: existingPosition.quantity - quantity
            }
        });
    }
    console.log(`Sold ${quantity} shares of ${symbol} at $${currentPrice} each, total proceeds $${totalProceeds}`);
}

