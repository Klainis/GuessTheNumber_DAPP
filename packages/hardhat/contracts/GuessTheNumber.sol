// SPDX-License-Identifier: MIT
pragma solidity >=0.8.0 <0.9.0;

/// @title Игра «Угадай число» с честным заданием числа (commit-reveal)
contract GuessTheNumber {
    address public owner;

    uint256 public roundId;        // номер текущего раунда
    bytes32 public commitment;     // хеш загаданного числа
    bool public roundActive;       // идёт приём догадок
    bool public revealed;          // число раскрыто
    uint256 public secretNumber;   // число (заполняется после раскрытия)
    uint256 public totalGuesses;   // сколько догадок в раунде

    // раунд => игрок => догадка / факт участия
    mapping(uint256 => mapping(address => uint256)) private guesses;
    mapping(uint256 => mapping(address => bool)) public hasGuessed;

    // События
    event RoundStarted(uint256 indexed roundId, bytes32 commitment);
    event GuessMade(uint256 indexed roundId, address indexed player, uint256 guess);
    event NumberRevealed(uint256 indexed roundId, uint256 number);

    // Проверка безопасности: только владелец
    modifier onlyOwner() {
        require(msg.sender == owner, "Only owner");
        _;
    }

    constructor() {
        owner = msg.sender;
    }

    // ---------- ФУНКЦИИ ЗАПИСИ ----------

    /// Организатор запускает раунд, публикуя хеш числа
    function startRound(bytes32 _commitment) external onlyOwner {
        require(!roundActive, "Round already active");
        require(_commitment != bytes32(0), "Empty commitment");

        roundId++;
        commitment = _commitment;
        roundActive = true;
        revealed = false;
        secretNumber = 0;
        totalGuesses = 0;

        emit RoundStarted(roundId, _commitment);
    }

    /// Игрок отправляет догадку (одна на адрес в раунде)
    function makeGuess(uint256 _guess) external {
        require(roundActive, "No active round");
        require(_guess >= 1 && _guess <= 100, "Guess must be 1-100");
        require(!hasGuessed[roundId][msg.sender], "Already guessed");

        guesses[roundId][msg.sender] = _guess;
        hasGuessed[roundId][msg.sender] = true;
        totalGuesses++;

        emit GuessMade(roundId, msg.sender, _guess);
    }

    /// Организатор раскрывает число; контракт сверяет хеш
    function revealNumber(uint256 _number, bytes32 _salt) external onlyOwner {
        require(roundActive, "No active round");
        require(
            keccak256(abi.encodePacked(_number, _salt)) == commitment,
            "Invalid reveal"
        );

        secretNumber = _number;
        roundActive = false;
        revealed = true;

        emit NumberRevealed(roundId, _number);
    }

    // ---------- ФУНКЦИИ ЧТЕНИЯ ----------

    /// Общая информация о раунде
    function getRoundInfo()
        external
        view
        returns (
            uint256 _roundId,
            bool _active,
            bool _revealed,
            uint256 _totalGuesses,
            uint256 _secret,
            bytes32 _commitment
        )
    {
        return (roundId, roundActive, revealed, totalGuesses, secretNumber, commitment);
    }

    /// Угадал ли игрок (true только после раскрытия числа)
    function isWinner(address _player) external view returns (bool) {
        return
            revealed &&
            hasGuessed[roundId][_player] &&
            guesses[roundId][_player] == secretNumber;
    }

    /// Догадка игрока в текущем раунде
    function getGuess(address _player) external view returns (uint256) {
        return guesses[roundId][_player];
    }
}