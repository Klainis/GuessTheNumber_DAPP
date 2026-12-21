// SPDX-License-Identifier: MIT
pragma solidity >=0.8.0 <0.9.0;

contract GuessTheNumber {
    address public owner;

    uint256 public roundId;
    bytes32 public commitment;
    bool public roundActive;
    bool public revealed;
    uint256 public secretNumber;
    uint256 public totalGuesses;

    mapping(uint256 => mapping(address => uint256)) private guesses;
    mapping(uint256 => mapping(address => bool)) public hasGuessed;

    mapping(address => uint256) public wins;
    address[] private leaderboardPlayers;
    mapping(address => bool) private isRegistered;

    mapping(uint256 => address[]) private roundPlayers;

    event RoundStarted(uint256 indexed roundId, bytes32 commitment);
    event GuessMade(uint256 indexed roundId, address indexed player, uint256 guess);
    event NumberRevealed(uint256 indexed roundId, uint256 number);

    modifier onlyOwner() {
        require(msg.sender == owner, "Only owner");
        _;
    }

    constructor() {
        owner = msg.sender;
    }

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

    function makeGuess(uint256 _guess) external {
        require(msg.sender != owner, "Organizer cannot guess");
        require(roundActive, "No active round");
        require(_guess >= 1 && _guess <= 100, "Guess must be 1-100");
        require(!hasGuessed[roundId][msg.sender], "Already guessed");

        guesses[roundId][msg.sender] = _guess;
        hasGuessed[roundId][msg.sender] = true;
        totalGuesses++;

        if (!isRegistered[msg.sender]) {
            isRegistered[msg.sender] = true;
            roundPlayers[roundId].push(msg.sender);
        }

        emit GuessMade(roundId, msg.sender, _guess);
    }

    function revealNumber(uint256 _number, bytes32 _salt) external onlyOwner {
        require(roundActive, "No active round");
        require(
            keccak256(abi.encodePacked(_number, _salt)) == commitment,
            "Invalid reveal"
        );

        secretNumber = _number;
        roundActive = false;
        revealed = true;

        address[] storage players = roundPlayers[roundId];

        for (uint256 i = 0; i < players.length; i++) {
            address player = players[i];

            leaderboardPlayers.push(player);

            if (guesses[roundId][player] == _number) {
                wins[player]++;
            }
        }

        emit NumberRevealed(roundId, _number);
    }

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

    function isWinner(address _player) external view returns (bool) {
        return
            revealed &&
            hasGuessed[roundId][_player] &&
            guesses[roundId][_player] == secretNumber;
    }

    function getGuess(address _player) external view returns (uint256) {
        return guesses[roundId][_player];
    }

    function getLeaderboard()
        external
        view
        returns (address[] memory players, uint256[] memory playerWins)
    {
        uint256 length = leaderboardPlayers.length;
        players = new address[](length);
        playerWins = new uint256[](length);

        for (uint256 i = 0; i < length; i++) {
            players[i] = leaderboardPlayers[i];
            playerWins[i] = wins[leaderboardPlayers[i]];
        }
    }
}
