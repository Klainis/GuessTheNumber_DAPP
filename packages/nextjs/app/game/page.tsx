"use client";

import { useEffect, useMemo, useState } from "react";
import { Address } from "@scaffold-ui/components";
import { encodePacked, keccak256, toHex } from "viem";
import { useAccount } from "wagmi";
import { useScaffoldReadContract, useScaffoldWriteContract } from "~~/hooks/scaffold-eth";
import { notification } from "~~/utils/scaffold-eth";

const SAVED_SECRET_KEY = "guessTheNumberSecret";
const SAVED_SALT_KEY = "guessTheNumberSalt";

const panelClass = "rounded-[22px] border border-[#2d3955] bg-[#181f33] p-6 text-[#f1f4fe] shadow-[0_18px_50px_rgba(0,0,0,0.18)]";
const mutedClass = "text-[#aab6d0]";
const inputClass = "h-[50px] w-full rounded-[11px] border border-[#364361] bg-[#141d30] px-[14px] text-[15px] text-[#f1f4fe] outline-none transition placeholder:text-[#9eaac5] focus:border-[#7189d4] focus:ring-2 focus:ring-[#7189d4]/20 disabled:cursor-not-allowed disabled:opacity-50";
const buttonClass = "inline-flex min-h-[44px] items-center justify-center rounded-[11px] px-5 text-[14px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-45";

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
  const hasGuessed = !!myGuess && myGuess > 0n;

  const status = active ? "Идёт приём догадок" : revealed ? "Число раскрыто" : "Раунд не запущен";
  const statusClass = active
    ? "border-[#665b2b] bg-[#5c5929] text-[#f8e9a7]"
    : revealed
      ? "border-[#326b3c] bg-[#295c2c] text-[#effff0]"
      : "border-[#3b4b7c] bg-[#29365c] text-[#c2ccff]";

  const leaderboardPlayers = leaderboard?.[0] ?? [];
  const leaderboardWins = leaderboard?.[1] ?? [];
  const ranking = useMemo(
    () =>
      leaderboardPlayers
        .map((player, index) => ({
          player,
          wins: leaderboardWins[index] ?? 0n,
        }))
        .sort((a, b) => (a.wins === b.wins ? 0 : a.wins > b.wins ? -1 : 1)),
    [leaderboardPlayers, leaderboardWins],
  );

  const handleGuess = async () => {
    if (isOwner) {
      notification.error("Организатор не может угадывать число");
      return;
    }

    const number = Number(guess);
    if (!Number.isInteger(number) || number < 1 || number > 100) {
      notification.error("Введите целое число от 1 до 100");
      return;
    }

    try {
      await writeContractAsync({
        functionName: "makeGuess",
        args: [BigInt(number)],
      });
      setGuess("");
    } catch (error) {
      console.error(error);
    }
  };

  const handleStart = async () => {
    const number = Number(secret);
    if (!Number.isInteger(number) || number < 1 || number > 100) {
      notification.error("Укажите целое загаданное число от 1 до 100");
      return;
    }

    const roundSalt = toHex(crypto.getRandomValues(new Uint8Array(32)));
    const hash = keccak256(encodePacked(["uint256", "bytes32"], [BigInt(number), roundSalt]));

    setSalt(roundSalt);
    localStorage.setItem(SAVED_SECRET_KEY, String(number));
    localStorage.setItem(SAVED_SALT_KEY, roundSalt);

    try {
      await writeContractAsync({
        functionName: "startRound",
        args: [hash],
      });
    } catch (error) {
      console.error(error);
    }
  };

  const handleReveal = async () => {
    const number = Number(secret);
    if (!Number.isInteger(number) || number < 1 || number > 100) {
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
        args: [BigInt(number), salt as `0x${string}`],
      });

      localStorage.removeItem(SAVED_SECRET_KEY);
      localStorage.removeItem(SAVED_SALT_KEY);
      setSecret("");
      setSalt("");
    } catch (error) {
      console.error(error);
    }
  };

  return (
    <main className="min-h-[calc(100vh-64px)] bg-[#111728] px-4 py-10 text-[#f1f4fe] sm:py-14">
      <div className="mx-auto flex w-full max-w-[632px] flex-col items-center gap-6">
        <h1 className="text-center text-[40px] font-bold leading-tight tracking-[-0.04em] sm:text-[48px]">
          Угадай число!
        </h1>

        {!isConnected && (
          <p className={`text-center text-sm ${mutedClass}`}>
            Подключите MetaMask кнопкой Connect в правом верхнем углу.
          </p>
        )}

        <section className={`${panelClass} w-full`}>
          <div className="mb-[18px] flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-[22px] font-semibold tracking-[-0.02em]">Состояние раунда</h2>
            <div className="flex items-center gap-2 text-[13px]">
              <span className={mutedClass}>Статус:</span>
              <span className={`rounded-full border px-[11px] py-[6px] font-semibold ${statusClass}`}>{status}</span>
            </div>
          </div>

          <div className="mb-[18px] grid grid-cols-3 gap-[10px]">
            <div className="rounded-xl bg-[#1c263d] px-[15px] py-[13px]">
              <p className={`mb-1 text-[13px] font-medium ${mutedClass}`}>Раунд №:</p>
              <p className="text-[30px] font-semibold leading-[35px] tracking-[-0.03em]">{roundId.toString()}</p>
            </div>
            <div className="rounded-xl bg-[#1c263d] px-[15px] py-[13px]">
              <p className={`mb-1 text-[13px] font-medium ${mutedClass}`}>Догадок:</p>
              <p className="text-[30px] font-semibold leading-[35px] tracking-[-0.03em]">{total.toString()}</p>
            </div>
            <div className="rounded-xl border border-[#3b4b7c] bg-[#222d4e] px-[15px] py-[13px] text-[#c2ccff]">
              <p className="mb-1 text-[13px] font-medium">Загаданное число:</p>
              <p className="text-[30px] font-semibold leading-[35px] tracking-[-0.03em]">{revealed ? secretNumber.toString() : "—"}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className={`text-[15px] font-medium ${mutedClass}`}>Организатор:</span>
            {owner ? <Address address={owner} /> : <span className={mutedClass}>Загрузка…</span>}
          </div>

          {isConnected && !isOwner && (
            <>
              <div className="my-5 h-px bg-[#2d3955]" />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className={`mr-2 text-[15px] font-medium ${mutedClass}`}>Моя догадка:</span>
                  <span className="text-[22px] font-semibold">{hasGuessed ? myGuess.toString() : "—"}</span>
                </div>
                {revealed && (
                  <div className="flex items-center gap-2">
                    <span className={`text-[15px] font-medium ${mutedClass}`}>Результат:</span>
                    <span
                      className={`rounded-full px-4 py-2 text-[14px] font-semibold ${iWon ? "bg-[#295c2c] text-[#effff0]" : "bg-[#402b40] text-[#f6c0ce]"}`}
                    >
                      {iWon ? "Вы угадали!" : "Не угадали"}
                    </span>
                  </div>
                )}
              </div>
            </>
          )}
        </section>

        {isConnected && !isOwner && (
          <section className={`${panelClass} w-full`}>
            <h2 className="mb-[18px] text-[22px] font-semibold tracking-[-0.02em]">Ваша догадка</h2>
            {hasGuessed ? (
              <p className={`text-sm ${mutedClass}`}>
                Вы уже отправили догадку в этом раунде. Дождитесь раскрытия числа организатором.
              </p>
            ) : (
              <div className="flex flex-col gap-[10px]">
                <input
                  className={inputClass}
                  placeholder="Число от 1 до 100"
                  type="number"
                  min={1}
                  max={100}
                  value={guess}
                  onChange={event => setGuess(event.target.value)}
                  disabled={!active || isPending}
                />
                <button
                  className={`${buttonClass} w-full bg-[#526cbd] text-white hover:bg-[#607bd0] disabled:bg-[#2a3653] disabled:text-[#a7b4d1]`}
                  onClick={handleGuess}
                  disabled={isPending || !active || !guess}
                >
                  {isPending ? "Отправка…" : "Угадать"}
                </button>
              </div>
            )}
            {!active && !revealed && <p className={`mt-3 text-xs ${mutedClass}`}>Организатор ещё не запустил раунд.</p>}
          </section>
        )}

        {isOwner && (
          <section className={`${panelClass} w-full`}>
            <h2 className="mb-[18px] text-[22px] font-semibold tracking-[-0.02em]">Панель организатора</h2>
            <input
              className={inputClass}
              placeholder="Загаданное число (1–100)"
              type="number"
              min={1}
              max={100}
              value={secret}
              onChange={event => setSecret(event.target.value)}
              disabled={active || isPending}
            />
            <p className={`mb-4 mt-3 text-[13px] leading-5 ${mutedClass}`}>
              Соль генерируется автоматически и сохраняется в браузере. Она понадобится для раскрытия числа.
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                className={`${buttonClass} flex-1 bg-[#526cbd] text-white hover:bg-[#607bd0]`}
                onClick={handleStart}
                disabled={isPending || active || !secret}
              >
                {isPending ? "Обработка…" : revealed ? "Запустить следующий раунд" : "Запустить раунд"}
              </button>
              <button
                className={`${buttonClass} flex-1 border border-[#526cbd] bg-[#222d4e] text-[#c2ccff] hover:bg-[#29365c]`}
                onClick={handleReveal}
                disabled={isPending || !active}
              >
                Раскрыть число
              </button>
            </div>
          </section>
        )}

        {revealed && (
          <section className={`${panelClass} mb-8 w-full`}>
            <h2 className="mb-5 text-[22px] font-semibold tracking-[-0.02em]">Таблица рейтинга</h2>
            {ranking.length === 0 ? (
              <p className={`text-sm ${mutedClass}`}>Пока нет игроков в рейтинге.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[420px] border-collapse text-left text-[14px]">
                  <thead>
                    <tr className={`border-b border-[#2d3955] text-[13px] ${mutedClass}`}>
                      <th className="pb-3 pr-3 font-medium">Место</th>
                      <th className="pb-3 pr-3 font-medium">Игрок</th>
                      <th className="pb-3 text-right font-medium">Правильных ответов</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ranking.map((item, index) => (
                      <tr key={item.player} className="border-b border-[#2d3955]/70 last:border-0">
                        <td className="py-3 pr-3 font-semibold text-[#c2ccff]">{index + 1}</td>
                        <td className="py-3 pr-3"><Address address={item.player} /></td>
                        <td className="py-3 text-right font-semibold">{item.wins.toString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}
      </div>
    </main>
  );
}
