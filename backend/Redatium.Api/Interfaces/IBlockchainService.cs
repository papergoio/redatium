using Redatium.Api.Entities.DataTransaction;

namespace Redatium.Api.Interfaces;

public interface IBlockchainService
{
    /// <summary>
    /// Records a data transaction on the blockchain
    /// </summary>
    /// <param name="transaction">The transaction to record</param>
    /// <returns>Blockchain transaction hash if successful, null otherwise</returns>
    Task<string?> RecordTransactionAsync(DataTransaction transaction);
}
