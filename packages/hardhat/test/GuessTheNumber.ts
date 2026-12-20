import { expect } from "chai";
import { network } from "hardhat";

const { ethers } = await network.create();

describe("GuessTheNumber", function () {
  let game: any;
  let player: any;

  const SECRET = 42n;
  const SALT = ethers.id("my-secret-salt"); // любая строка -> bytes32
  // хеш считается так же, как в контракте: keccak256(abi.encodePacked(number, salt))
  const COMMITMENT = ethers.solidityPackedKeccak256(["uint256", "bytes32"], [SECRET, SALT]);

  beforeEach(async () => {
    [, player] = await ethers.getSigners();
    game = await ethers.deployContract("GuessTheNumber"); // конструктор без аргументов
  });

  // 1. Тест write-функции
  it("makeGuess сохраняет догадку игрока", async () => {
    await game.startRound(COMMITMENT);
    await game.connect(player).makeGuess(42);

    expect(await game.hasGuessed(1, player.address)).to.equal(true);
    expect(await game.getGuess(player.address)).to.equal(42n);
    expect(await game.totalGuesses()).to.equal(1n);
  });

  // 2. Тест события
  it("makeGuess эмитит событие GuessMade", async () => {
    await game.startRound(COMMITMENT);

    await expect(game.connect(player).makeGuess(42)).to.emit(game, "GuessMade").withArgs(1n, player.address, 42n);
  });

  // 3. Тест require (ошибочный сценарий)
  it("не даёт сделать догадку вне диапазона 1-100", async () => {
    await game.startRound(COMMITMENT);

    await expect(game.connect(player).makeGuess(101)).to.be.revertedWith("Guess must be 1-100");
  });

  // Дополнительные тесты (по желанию)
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
});
