import { deployScript, artifacts } from "../rocketh/deploy.js";

export default deployScript(
  async ({ namedAccounts, deploy }) => {
    const { deployer } = namedAccounts;

    await deploy("GuessTheNumber", {
      account: deployer,
      artifact: artifacts.GuessTheNumber,
    });
  },
  { tags: ["GuessTheNumber"] },
);
