import { useState } from 'react';
import { RotateCcw } from 'lucide-react';

export default function TicTacToe() {
  const [board, setBoard] = useState(Array(9).fill(null));
  const [xIsNext, setXIsNext] = useState(true);

  const calculateWinner = (squares) => {
    const lines = [
      [0, 1, 2], [3, 4, 5], [6, 7, 8], // rows
      [0, 3, 6], [1, 4, 7], [2, 5, 8], // cols
      [0, 4, 8], [2, 4, 6] // diagonals
    ];
    for (let i = 0; i < lines.length; i++) {
      const [a, b, c] = lines[i];
      if (squares[a] && squares[a] === squares[b] && squares[a] === squares[c]) {
        return squares[a];
      }
    }
    return null;
  };

  const handleClick = (i) => {
    if (board[i] || calculateWinner(board)) return;
    
    const newBoard = [...board];
    newBoard[i] = xIsNext ? 'X' : 'O';
    setBoard(newBoard);
    setXIsNext(!xIsNext);
  };

  const resetGame = () => {
    setBoard(Array(9).fill(null));
    setXIsNext(true);
  };

  const winner = calculateWinner(board);
  const isDraw = !winner && board.every(square => square !== null);
  
  let status;
  if (winner) status = `Winner: ${winner}`;
  else if (isDraw) status = 'Draw!';
  else status = `Next player: ${xIsNext ? 'X' : 'O'}`;

  return (
    <div className="flex flex-col items-center">
      <div className="text-xl font-bold mb-6 h-8 text-white">
        {status}
      </div>
      
      <div className="grid grid-cols-3 gap-2 bg-dark-700 p-2 rounded-xl">
        {board.map((square, i) => (
          <button
            key={i}
            className={`w-24 h-24 bg-dark-900 rounded-lg text-4xl font-bold flex items-center justify-center transition-colors
              ${!square && !winner ? 'hover:bg-dark-800' : ''}
              ${square === 'X' ? 'text-emerald-400' : 'text-blue-400'}
            `}
            onClick={() => handleClick(i)}
            disabled={!!square || !!winner}
          >
            {square}
          </button>
        ))}
      </div>

      <button 
        onClick={resetGame}
        className="mt-8 flex items-center gap-2 bg-dark-700 hover:bg-dark-600 px-6 py-2 rounded-lg font-medium transition-colors"
      >
        <RotateCcw className="w-4 h-4" /> Reset Game
      </button>
    </div>
  );
}
