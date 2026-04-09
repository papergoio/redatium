using Redatium.Api.Entities.DataTransaction;
using Redatium.Api.Interfaces;

namespace Redatium.Api.Services;

public class BlockchainService : IBlockchainService
{
    private readonly ILogger<BlockchainService> _logger;

    public BlockchainService(ILogger<BlockchainService> logger)
    {
        _logger = logger;
    }

    public async Task<string?> RecordTransactionAsync(DataTransaction transaction)
    {
        // Stub implementation - logs the attempt and returns null
        // In a real implementation, this would:
        // 1. Connect to blockchain network (e.g., Ethereum)
        // 2. Create a transaction with the data hash
        // 3. Submit to blockchain
        // 4. Wait for confirmation
        // 5. Return the transaction hash

        _logger.LogInformation(
            "Blockchain recording attempt for transaction {TransactionId}: Buyer={BuyerId}, Seller={SellerId}, Dataset={DatasetId}, Amount={Amount}",
            transaction.Id,
            transaction.BuyerId,
            transaction.SellerId,
            transaction.DatasetId,
            transaction.Amount
        );

        // Simulate async operation
        await Task.Delay(100);

        // Return null to indicate blockchain recording is not yet implemented
        // This is non-blocking as per TDD specification
        _logger.LogWarning("Blockchain service is not implemented. Transaction {TransactionId} was not recorded on blockchain.", transaction.Id);

        return null;
    }
}
