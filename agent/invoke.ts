import { executeBuy, executeSell, calculateModelPNL, prisma } from "../trading/executetrade.ts"
import { ToolCallType } from "../generated/prisma/client"

interface ToolCall {
    id: string
    type: string
    function: {
        name: string
        arguments: string
    };
}

export async function invokeTools(
    toolCalls: ToolCall[], 
    modelId: string, 
    invocationId: string
) {
    const results = []
    
    for (const toolCall of toolCalls) {
        const functionName = toolCall.function.name
        const args = JSON.parse(toolCall.function.arguments)
        
        let result
        let toolCallType: ToolCallType
        
        switch (functionName) {
            case "createPosition":
                await executeBuy(modelId, args.symbol, args.quantity);
                toolCallType = ToolCallType.CREATE_POSITION;
                    
                const position = await prisma.positions.findFirst({
                    where: { modelId, symbol: args.symbol }
                });
                    
                result = {
                    success: true,
                    message: `Successfully bought ${args.quantity} shares of ${args.symbol}`,
                    reason: args.reason,
                    position: {
                        symbol: args.symbol,
                        quantity: position?.quantity,
                        averagePrice: position?.averagePrice
                    }
                };
                break;
                    
            case "closePosition":
                await executeSell(modelId, args.symbol, args.quantity)
                toolCallType = ToolCallType.CLOSE_POSITION
                    
                const remainingPosition = await prisma.positions.findFirst({
                    where: { modelId, symbol: args.symbol }
                })
                    
                result = {
                    success: true,
                    message: `Successfully sold ${args.quantity} shares of ${args.symbol}`,
                    reason: args.reason,
                    remainingQuantity: remainingPosition?.quantity || 0
                }
                break;
                    
                default:
                    throw new Error(`Unknown tool: ${functionName}`);
            }
            
            await prisma.toolCalls.create({
                data: {
                    invocationId,
                    toolCallType,
                    metadata: JSON.stringify({
                        symbol: args.symbol,
                        quantity: args.quantity,
                        reason: args.reason,
                        result
                    })
                }
            });
        
        results.push({
            tool_call_id: toolCall.id,
            role: "tool",
            name: functionName,
            content: JSON.stringify(result)
        });
    }
    
    const pnl = await calculateModelPNL(modelId);
    console.log(`Updated Portfolio PnL for ${modelId}: $${pnl.toFixed(2)}`);
    
    return results;
}