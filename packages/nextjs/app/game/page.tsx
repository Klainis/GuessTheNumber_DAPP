"use client";

import { useState } from "react";
import { Address } from "@scaffold-ui/components";
import { encodePacked, keccak256, toHex } from "viem";
import { useAccount } from "wagmi";
import { useScaffoldReadContract, useScaffoldWriteContract } from "~~/hooks/scaffold-eth";
import { notification } from "~~/utils/scaffold-eth";

export default function GamePage() {
  const { address, isConnected } = useAccount();

  const [guess, setGuess] = useState("");
  const [secret, setSecret] = useState("");
  const [salt, setSalt] = useState("");

  const { data: roundInfo } = useScaffoldReadContract({
    contractName: "GuessTheNumber",
    functionName: "getRoundInfo",
  });
  const { data: owner } = useScaffoldReadContract({
    contractName: "GuessTheNumber",
    functionName: "owner",
  });
  const { data: myGuess } = useScaffoldReadContract({
    contractName: "GuessTheNumber",
    functionName: "getGuess",
    args: [address],
  });
  const { data: iWon } = useScaffoldReadContract({
    contractName: "GuessTheNumber",
    functionName: "isWinner",
    args: [address],
  });
  const { data: leaderboard } = useScaffoldReadContract({
    contractName: "GuessTheNumber",
    functionName: "getLeaderboard",
  });

  const { writeContractAsync, isPending } = useScaffoldWriteContract({
    contractName: "GuessTheNumber",
  });

  const [roundId, active, revealed, total, secretNumber] = roundInfo ?? [0n, false, false, 0n, 0n];
  const isOwner = !!address && !!owner && address.toLowerCase() === owner.toLowerCase();
  const status = active ? "Идёт приём догадок" : revealed ? "Число раскрыто" : "Раунд не запущен";

  const handleGuess = async () => {
    const n = Number(guess);
    if (!Number.isInteger(n) || n < 1 || n > 100) {
      notification.error("Введите целое число от 1 до 100");
      return;
    }
    try {
      await writeContractAsync({ functionName: "makeGuess", args: [BigInt(n)] });
      setGuess("");
    } catch (e) {
      console.error(e);
    }
  };

  const generateSalt = () => setSalt(toHex(crypto.getRandomValues(new Uint8Array(32))));

  const handleStart = async () => {
    const n = Number(secret);
    if (!Number.isInteger(n) || n < 1 || n > 100 || !/^0x[0-9a-fA-F]{64}$/.test(salt)) {
      notification.error("Укажите число 1–100 и корректную соль");
      return;
    }
    const hash = keccak256(encodePacked(["uint256", "bytes32"], [BigInt(n), salt as `0x${string}`]));
    try {
      await writeContractAsync({ functionName: "startRound", args: [hash] });
    } catch (e) {
      console.error(e);
    }
  };

  const handleReveal = async () => {
    const n = Number(secret);

    if (!Number.isInteger(n) || n < 1 || n > 100) {
      notification.error("Введите загаданное число от 1 до 100");
      return;
    }

    if (!/^0x[0-9a-fA-F]{64}$/.test(salt)) {
      notification.error("Соль должна содержать 32 байта (0x + 64 символа)");
      return;
    }

    try {
      await writeContractAsync({
        functionName: "revealNumber",
        args: [BigInt(n), salt as `0x${string}`],
      });
    } catch (e) {
      console.error(e);
    }
  };

  const leaderboardPlayers = leaderboard?.[0] ?? [];
  const leaderboardWins = leaderboard?.[1] ?? [];
  const ranking = leaderboardPlayers
    .map((player, index) => ({ player, wins: leaderboardWins[index] ?? 0n }))
    .sort((a, b) => (a.wins === b.wins ? 0 : a.wins > b.wins ? -1 : 1));

  return (
    <div className="flex flex-col items-center gap-6 pt-10 px-4">
      <h1 className="text-4xl font-bold">Угадай число</h1>

      {!isConnected && <p className="text-lg">Подключите MetaMask кнопкой «Connect» справа сверху.</p>}

      <div className="card bg-base-100 shadow-xl w-full max-w-md p-6">
        <h2 className="text-2xl font-semibold mb-2">Состояние раунда</h2>
        <p>Раунд №: {roundId.toString()}</p>
        <p>Статус: {status}</p>
        <p>Догадок: {total.toString()}</p>
        {revealed && <p>Загаданное число: {secretNumber.toString()}</p>}
        <div className="flex items-center gap-2 mt-2">
          Организатор: <Address address={owner} />
        </div>
        {isConnected && (
          <div className="mt-3 border-t pt-3">
            <p>Моя догадка: {myGuess && myGuess > 0n ? myGuess.toString() : "—"}</p>
            {revealed && <p>Результат: {iWon ? "Вы угадали!" : "Не угадали"}</p>}
          </div>
        )}
      </div>

      <div className="card bg-base-100 shadow-xl w-full max-w-md p-6">
        <h2 className="text-2xl font-semibold mb-2">Ваша догадка</h2>
        <input
          className="input input-bordered w-full"
          placeholder="Число от 1 до 100"
          value={guess}
          onChange={e => setGuess(e.target.value)}
        />
        <button className="btn btn-primary mt-3" onClick={handleGuess} disabled={!isConnected || isPending || !active}>
          {isPending ? <span className="loading loading-spinner" /> : "Угадать"}
        </button>
      </div>

      {isOwner && (
        <div className="card bg-base-100 shadow-xl w-full max-w-md p-6">
          <h2 className="text-2xl font-semibold mb-2">Панель организатора</h2>
          <input
            className="input input-bordered w-full mb-2"
            placeholder="Загаданное число (1–100)"
            value={secret}
            onChange={e => setSecret(e.target.value)}
          />
          <input
            className="input input-bordered w-full mb-2"
            placeholder="Соль (0x...)"
            value={salt}
            onChange={e => setSalt(e.target.value)}
          />
          <button className="btn btn-outline btn-sm mb-3" onClick={generateSalt}>
            Сгенерировать соль
          </button>
          <p className="text-sm opacity-70 mb-3">Запишите число и соль: они нужны для раскрытия.</p>
          <div className="flex gap-2">
            <button className="btn btn-secondary" onClick={handleStart} disabled={isPending || active}>
              Запустить раунд
            </button>
            <button className="btn btn-accent" onClick={handleReveal} disabled={isPending || !active}>
              Раскрыть число
            </button>
          </div>
        </div>
      )}

      <div className="card bg-base-100 shadow-xl w-full max-w-2xl p-6 mb-10">
        <h2 className="text-2xl font-semibold mb-4">Таблица рейтинга</h2>
        {ranking.length === 0 ? (
          <p className="text-sm opacity-70">
            Пока нет игроков в рейтинге. Он появится после первых догадок и раскрытия раунда.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="table w-full">
              <thead>
                <tr>
                  <th>Место</th>
                  <th>Игрок</th>
                  <th className="text-right">Правильных ответов</th>
                </tr>
              </thead>
              <tbody>
                {ranking.map((item, index) => (
                  <tr key={item.player}>
                    <td>{index + 1}</td>
                    <td>
                      <Address address={item.player} />
                    </td>
                    <td className="text-right">{item.wins.toString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
