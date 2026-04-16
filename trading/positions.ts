import { PrismaClient } from "../generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { calculateModelPNL } from "./executetrade.ts";

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL!,
});

export const prisma = new PrismaClient({
  adapter,
});

export async function getPositions(modelId: string){
    const positions = await prisma.positions.findMany({
        where: { modelId }
    })
    return {
        modelId,
        positions,
        totalPNL: await calculateModelPNL(modelId)
    }
}