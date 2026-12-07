import { PrismaClient, ApiSlotCategory } from '@prisma/client';
import { decryptSecret } from '../security/encryption';

const prisma = new PrismaClient();

export class ApiRouter {
  static async routeRequest(userId: string, category: ApiSlotCategory, execute: (apiKey: string, endpoint?: string, model?: string) => Promise<any>) {
    // 1. Fetch configured slots ordered by primary -> priority
    const slots = await prisma.apiConnection.findMany({
      where: { userId, category, isEnabled: true },
      orderBy: [{ isPrimary: 'desc' }, { slotNumber: 'asc' }]
    });

    if (slots.length === 0) {
      throw new Error(`No enabled API slot found in category: ${category}. Please configure one in API Management.`);
    }

    let lastError: Error | null = null;

    // 2. Fallback loop across available active slots
    for (const slot of slots) {
      const startTime = Date.now();
      try {
        const plainApiKey = decryptSecret(slot.encryptedKey);
        const result = await execute(plainApiKey, slot.endpoint || undefined, slot.modelName || undefined);

        // Record usage & health
        await prisma.apiUsageLog.create({
          data: {
            connectionId: slot.id,
            tokensUsed: result.usage?.totalTokens || 0,
            statusCode: 200,
            durationMs: Date.now() - startTime
          }
        });

        await prisma.apiConnection.update({
          where: { id: slot.id },
          data: { healthStatus: 'HEALTHY', lastUsedAt: new Date() }
        });

        return result;
      } catch (err: any) {
        lastError = err;
        await prisma.apiHealthCheck.create({
          data: {
            connectionId: slot.id,
            status: 'FAILING',
            latencyMs: Date.now() - startTime,
            errorDetails: err.message
          }
        });

        await prisma.apiConnection.update({
          where: { id: slot.id },
          data: { healthStatus: 'DEGRADED' }
        });

        // Continue to backup slot
        continue;
      }
    }

    throw new Error(`All configured API slots failed for ${category}. Last error: ${lastError?.message}`);
  }
}
