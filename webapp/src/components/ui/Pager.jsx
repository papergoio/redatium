import './Pager.css';

/**
 * Simple Pager Component - Icon-only Previous/Next buttons
 */
function Pager({ currentPage, totalPages, onPageChange, totalRecords }) {
  const handlePrevious = () => {
    if (currentPage > 1) {
      onPageChange(currentPage - 1);
    }
  };

  const handleNext = () => {
    if (currentPage < totalPages) {
      onPageChange(currentPage + 1);
    }
  };

  if (totalRecords === 0 || totalPages <= 1) {
    return null;
  }

  return (
    <div className="pager">
      <button
        onClick={handlePrevious}
        disabled={currentPage <= 1}
        className="pager-btn"
      >
        ←
      </button>
      <button
        onClick={handleNext}
        disabled={currentPage >= totalPages}
        className="pager-btn"
      >
        →
      </button>
    </div>
  );
}

export default Pager;
