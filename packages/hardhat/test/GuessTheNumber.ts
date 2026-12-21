import { expect } from "chai";
import { network } from "hardhat";

const { ethers } = await network.create();

describe("GuessTheNumber", function () {
  let game: any;
  let player: any;
  let owner: any;

  const SECRET = 42n;
  const SALT = ethers.id("my-secret-salt");

  const COMMITMENT = ethers.solidityPackedKeccak256(["uint256", "bytes32"], [SECRET, SALT]);

  beforeEach(async () => {
    [owner, player] = await ethers.getSigners();
    [, player] = await ethers.getSigners();
    game = await ethers.deployContract("GuessTheNumber");
  });

  // Test 1: write
  it("makeGuess сохраняет догадку игрока", async () => {
    await game.startRound(COMMITMENT);
    await game.connect(player).makeGuess(42);

    expect(await game.hasGuessed(1, player.address)).to.equal(true);
    expect(await game.getGuess(player.address)).to.equal(42n);
    expect(await game.totalGuesses()).to.equal(1n);
  });

  // Test 2: events
  it("makeGuess эмитит событие GuessMade", async () => {
    await game.startRound(COMMITMENT);

    await expect(game.connect(player).makeGuess(42)).to.emit(game, "GuessMade").withArgs(1n, player.address, 42n);
  });

  // Test 3: require
  it("не даёт сделать догадку вне диапазона", async () => {
    await game.startRound(COMMITMENT);

    await expect(game.connect(player).makeGuess(101)).to.be.revertedWith("Guess must be 1-100");
  });

  // Another tests
  it("только владелец может запускать раунд", async () => {
    await expect(game.connect(player).startRound(COMMITMENT)).to.be.revertedWith("Only owner");
  });

  it("нельзя угадывать дважды в одном раунде", async () => {
    await game.startRound(COMMITMENT);
    await game.connect(player).makeGuess(10);

    await expect(game.connect(player).makeGuess(20)).to.be.revertedWith("Already guessed");
  });

  it("после раскрытия числа победитель определяется верно", async () => {
    await game.startRound(COMMITMENT);
    await game.connect(player).makeGuess(42);
    await game.revealNumber(SECRET, SALT);

    expect(await game.isWinner(player.address)).to.equal(true);
  });

  it("организатор не может угадывать", async () => {
    await game.startRound(COMMITMENT);

    await expect(game.connect(owner).makeGuess(42)).to.be.revertedWith("Organizer cannot guess");
  });

  it("добавляет игроков в рейтинг только после раскрытия числа", async () => {
    await game.startRound(COMMITMENT);
    await game.connect(player).makeGuess(42);

    const [beforeReveal] = await game.getLeaderboard();

    expect(beforeReveal).to.have.length(0);

    await game.revealNumber(SECRET, SALT);

    const [players, playerWins] = await game.getLeaderboard();

    expect(players).to.deep.equal([player.address]);
    expect(playerWins).to.deep.equal([1n]);
  });
});
