"use client";

import { useEffect, useState } from "react";
import { Address } from "@scaffold-ui/components";
import { encodePacked, keccak256, toHex } from "viem";
import { useAccount } from "wagmi";
import { useScaffoldReadContract, useScaffoldWriteContract } from "~~/hooks/scaffold-eth";
import { notification } from "~~/utils/scaffold-eth";

const SAVED_SECRET_KEY = "guessTheNumberSecret";
const SAVED_SALT_KEY = "guessTheNumberSalt";

export default function GamePage() {
  const { address, isConnected } = useAccount();

  const [guess, setGuess] = useState("");
  const [secret, setSecret] = useState("");
  const [salt, setSalt] = useState("");

  useEffect(() => {
    setSecret(localStorage.getItem(SAVED_SECRET_KEY) ?? "");
    setSalt(localStorage.getItem(SAVED_SALT_KEY) ?? "");
  }, []);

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
    if (isOwner) {
      notification.error("Организатор не может угадывать число");
      return;
    }

    const n = Number(guess);

    if (!Number.isInteger(n) || n < 1 || n > 100) {
      notification.error("Введите целое число от 1 до 100");
      return;
    }

    try {
      await writeContractAsync({
        functionName: "makeGuess",
        args: [BigInt(n)],
      });

      setGuess("");
    } catch (e) {
      console.error(e);
    }
  };

  const handleStart = async () => {
    const n = Number(secret);

    if (!Number.isInteger(n) || n < 1 || n > 100) {
      notification.error("Укажите целое загаданное число от 1 до 100");
      return;
    }

    const roundSalt = toHex(crypto.getRandomValues(new Uint8Array(32)));

    const hash = keccak256(encodePacked(["uint256", "bytes32"], [BigInt(n), roundSalt]));

    setSalt(roundSalt);

    localStorage.setItem(SAVED_SECRET_KEY, String(n));
    localStorage.setItem(SAVED_SALT_KEY, roundSalt);

    try {
      await writeContractAsync({
        functionName: "startRound",
        args: [hash],
      });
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
      notification.error("Не удалось найти сохранённую соль");
      return;
    }

    try {
      await writeContractAsync({
        functionName: "revealNumber",
        args: [BigInt(n), salt as `0x${string}`],
      });

      localStorage.removeItem(SAVED_SECRET_KEY);
      localStorage.removeItem(SAVED_SALT_KEY);

      setSecret("");
      setSalt("");
    } catch (e) {
      console.error(e);
    }
  };

  const leaderboardPlayers = leaderboard?.[0] ?? [];
  const leaderboardWins = leaderboard?.[1] ?? [];

  const ranking = leaderboardPlayers
    .map((player, index) => ({
      player,
      wins: leaderboardWins[index] ?? 0n,
    }))
    .sort((a, b) => (a.wins === b.wins ? 0 : a.wins > b.wins ? -1 : 1));

  return (
    <div className="flex flex-col items-center gap-6 px-4 pt-10">
      <h1 className="text-4xl font-bold">Угадай число</h1>

      {!isConnected && <p className="text-lg">Подключите MetaMask кнопкой «Connect» справа сверху.</p>}

      <div className="card w-full max-w-md bg-base-100 p-6 shadow-xl">
        <h2 className="mb-2 text-2xl font-semibold">Состояние раунда</h2>

        <p>Раунд №: {roundId.toString()}</p>
        <p>Статус: {status}</p>
        <p>Догадок: {total.toString()}</p>

        {revealed && <p>Загаданное число: {secretNumber.toString()}</p>}

        <div className="mt-2 flex items-center gap-2">
          Организатор: <Address address={owner} />
        </div>

        {isConnected && !isOwner && (
          <div className="mt-3 border-t pt-3">
            <p>Моя догадка: {myGuess && myGuess > 0n ? myGuess.toString() : "—"}</p>

            {revealed && <p>Результат: {iWon ? "Вы угадали!" : "Не угадали"}</p>}
          </div>
        )}
      </div>

      {isConnected && !isOwner && (
        <div className="card w-full max-w-md bg-base-100 p-6 shadow-xl">
          <h2 className="mb-2 text-2xl font-semibold">Ваша догадка</h2>

          <input
            className="input input-bordered w-full"
            placeholder="Число от 1 до 100"
            type="number"
            min="1"
            max="100"
            value={guess}
            onChange={e => setGuess(e.target.value)}
          />

          <button className="btn btn-primary mt-3" onClick={handleGuess} disabled={isPending || !active}>
            {isPending ? <span className="loading loading-spinner" /> : "Угадать"}
          </button>
        </div>
      )}

      {isOwner && (
        <div className="card w-full max-w-md bg-base-100 p-6 shadow-xl">
          <h2 className="mb-2 text-2xl font-semibold">Панель организатора</h2>

          <input
            className="input input-bordered mb-3 w-full"
            placeholder="Загаданное число (1–100)"
            type="number"
            min="1"
            max="100"
            value={secret}
            onChange={e => setSecret(e.target.value)}
            disabled={active}
          />

          <p className="mb-3 text-sm opacity-70">
            Соль будет сгенерирована автоматически и сохранена в браузере. Она понадобится для раскрытия числа.
          </p>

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

      <div className="card mb-10 w-full max-w-2xl bg-base-100 p-6 shadow-xl">
        <h2 className="mb-4 text-2xl font-semibold">Таблица рейтинга</h2>

        {ranking.length === 0 ? (
          <p className="text-sm opacity-70">Пока нет игроков в рейтинге. Он появится после раскрытия первого раунда.</p>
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
