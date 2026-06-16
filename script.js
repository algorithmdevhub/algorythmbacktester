const opposite = s => s === "P" ? "B" : "P";

function getPattern(player, index, firstHand) {

    switch (player) {

        case 3:
            return Math.floor(index / 2) % 2 === 0
                ? firstHand
                : opposite(firstHand);

        case 4:
            return Math.floor(index / 3) % 2 === 0
                ? firstHand
                : opposite(firstHand);

        case 5:
            return index % 2 === 0
                ? firstHand
                : opposite(firstHand);

        case 6: {
            const seq = [
                firstHand,
                opposite(firstHand),
                opposite(firstHand),
                firstHand
            ];

            return seq[index % 4];
        }

        case 7: {
            const seq = [
                firstHand,
                opposite(firstHand),
                opposite(firstHand),
                opposite(firstHand),
                firstHand
            ];

            return seq[index % 5];
        }

        case 8: {

            const seq = firstHand === "P"
                ? ["P", "B", "P", "P", "B", "B"]
                : ["B", "P", "B", "B", "P", "P"];

            return seq[index % 6];
        }
    }

    return "";
}

function calculateDecision(hands, unit, rules) {

    const firstHand = hands[0];

    if (!firstHand) {

        return {
            side: "NB",
            amount: 0
        };
    }

    const nextSides = [];
    const nextAmounts = [];
    const profits = [];
    const peaks = [];

    for (let player = 1; player <= 8; player++) {

        let totalProfit = 0;
        let peakProfit = 0;

        let cycleProfit = 0;
        let betAmount = unit;

        for (let i = 0; i < hands.length; i++) {

            const actual = hands[i];

            let betSide;

            if (player === 1) {

                betSide = i === 0
                    ? firstHand
                    : hands[i - 1];

            } else if (player === 2) {

                betSide = i === 0
                    ? opposite(firstHand)
                    : opposite(hands[i - 1]);

            } else {

                betSide = getPattern(
                    player,
                    i,
                    firstHand
                );
            }

            /*
             * Seed hand only.
             * No bet is settled yet.
             */
            if (i === 0) {
                continue;
            }

            const win = betSide === actual;

            if (win) {

                totalProfit += betAmount;
                cycleProfit += betAmount;

                peakProfit = Math.max(
                    peakProfit,
                    totalProfit
                );

                if (cycleProfit >= unit) {

                    cycleProfit = 0;
                    betAmount = unit;

                } else {

                    betAmount = Math.min(
                        betAmount + unit,
                        unit - cycleProfit
                    );

                    if (betAmount < unit) {
                        betAmount = unit;
                    }
                }

            } else {

                totalProfit -= betAmount;
                cycleProfit -= betAmount;
            }
        }

        const lastIndex = hands.length - 1;

        let nextSide;

        if (player === 1) {

            nextSide = hands[lastIndex];

        } else if (player === 2) {

            nextSide = opposite(
                hands[lastIndex]
            );

        } else {

            nextSide = getPattern(
                player,
                lastIndex + 1,
                firstHand
            );
        }

        nextSides.push(nextSide);
        nextAmounts.push(betAmount);

        profits.push(totalProfit);
        peaks.push(peakProfit);
    }

    function build(metric, isMax) {

        const target = isMax
            ? Math.max(...metric)
            : Math.min(...metric);

        const indexes = metric
            .map((v, i) => v === target ? i : -1)
            .filter(i => i !== -1);

        const sides = [
            ...new Set(
                indexes.map(i => nextSides[i])
            )
        ];

        return {

            side:
                sides.length === 1
                    ? sides[0]
                    : "NB",

            amount: Math.max(
                ...indexes.map(
                    i => nextAmounts[i]
                )
            )
        };
    }

    const selections = [];

    if (rules.hp) {
        selections.push(
            build(peaks, true)
        );
    }

    if (rules.lp) {
        selections.push(
            build(peaks, false)
        );
    }

    if (rules.hc) {
        selections.push(
            build(profits, true)
        );
    }

    if (rules.lc) {
        selections.push(
            build(profits, false)
        );
    }

    if (selections.length === 0) {

        return {
            side: "NB",
            amount: 0
        };
    }

    const sides = [
        ...new Set(
            selections.map(x => x.side)
        )
    ];

    return {

        side:
            sides.length === 1 &&
            sides[0] !== "NB"
                ? sides[0]
                : "NB",

        amount: Math.max(
            ...selections.map(
                x => x.amount
            )
        )
    };
}

function runSimulation(rules, continuous = false) {

    const unit =
        Number(
            document.getElementById("unit").value
        );

    const bankroll =
        Number(
            document.getElementById("bankroll").value
        );

    const shoes =
        document
        .getElementById("shoes")
        .value
        .trim()
        .split("\n")
        .map(x => x.trim())
        .filter(x => x.length);

    let totalProfit = 0;
    let bets = 0;
    let wins = 0;
    let losses = 0;

    let bestShoe = -Infinity;
    let worstShoe = Infinity;

    // Continuous mode keeps history alive
    let continuousHands = [];

    shoes.forEach(shoe => {

        let hands = continuous
            ? continuousHands
            : [];

        let shoeProfit = 0;

        for (let i = 0; i < shoe.length; i++) {

            const actual = shoe[i];

            const decision =
                calculateDecision(
                    hands,
                    unit,
                    rules
                );

            /*
             * Exact Algorythm timing:
             * 1. Calculate decision from existing history
             * 2. Settle using current hand
             * 3. Append current hand
             */

            if (
                hands.length >= 2 &&
                decision.side !== "NB"
            ) {

                bets++;

                if (
                    decision.side === actual
                ) {

                    wins++;

                    shoeProfit +=
                        decision.amount;

                } else {

                    losses++;

                    shoeProfit -=
                        decision.amount;
                }
            }

            hands.push(actual);
        }

        totalProfit += shoeProfit;

        bestShoe = Math.max(
            bestShoe,
            shoeProfit
        );

        worstShoe = Math.min(
            worstShoe,
            shoeProfit
        );

        if (continuous) {
            continuousHands = hands;
        }
    });

    return {

        mode:
            continuous
                ? "Continuous"
                : "Reset Every Shoe",

        shoes: shoes.length,

        startingBankroll:
            bankroll,

        endingBankroll:
            bankroll + totalProfit,

        profit: totalProfit,

        bets,
        wins,
        losses,

        winRate:
            bets
                ? (
                    wins / bets * 100
                  ).toFixed(2)
                : "0.00",

        bestShoe:
            bestShoe === -Infinity
                ? 0
                : bestShoe,

        worstShoe:
            worstShoe === Infinity
                ? 0
                : worstShoe
    };
}

function displaySingle(resetResult, continuousResult) {

    document.getElementById(
        "results"
    ).innerHTML = `

    <table>
        <tr>
            <th>Mode</th>
            <th>Shoes</th>
            <th>Profit</th>
            <th>Ending Bankroll</th>
            <th>Bets</th>
            <th>Wins</th>
            <th>Losses</th>
            <th>Win Rate</th>
            <th>Best Shoe</th>
            <th>Worst Shoe</th>
        </tr>

        <tr>
            <td>${resetResult.mode}</td>
            <td>${resetResult.shoes}</td>
            <td>${resetResult.profit}</td>
            <td>${resetResult.endingBankroll}</td>
            <td>${resetResult.bets}</td>
            <td>${resetResult.wins}</td>
            <td>${resetResult.losses}</td>
            <td>${resetResult.winRate}%</td>
            <td>${resetResult.bestShoe}</td>
            <td>${resetResult.worstShoe}</td>
        </tr>

        <tr>
            <td>${continuousResult.mode}</td>
            <td>${continuousResult.shoes}</td>
            <td>${continuousResult.profit}</td>
            <td>${continuousResult.endingBankroll}</td>
            <td>${continuousResult.bets}</td>
            <td>${continuousResult.wins}</td>
            <td>${continuousResult.losses}</td>
            <td>${continuousResult.winRate}%</td>
            <td>${continuousResult.bestShoe}</td>
            <td>${continuousResult.worstShoe}</td>
        </tr>

    </table>
    `;
}

function runSelected() {

    const rules = {

        hp:
            document.getElementById("hp").checked,

        hc:
            document.getElementById("hc").checked,

        lp:
            document.getElementById("lp").checked,

        lc:
            document.getElementById("lc").checked
    };

    const resetResult =
        runSimulation(
            rules,
            false
        );

    const continuousResult =
        runSimulation(
            rules,
            true
        );

    displaySingle(
        resetResult,
        continuousResult
    );
}

function compareAll() {

    const tests = [

        {
            name: "Steady",
            hp: true
        },

        {
            name: "Adaptive",
            hc: true
        },

        {
            name: "Aggressive",
            lp: true
        },

        {
            name: "Dynamic",
            lc: true
        },

        {
            name: "Steady + Adaptive",
            hp: true,
            hc: true
        },

        {
            name: "Steady + Aggressive",
            hp: true,
            lp: true
        },

        {
            name: "Steady + Dynamic",
            hp: true,
            lc: true
        },

        {
            name: "Adaptive + Aggressive",
            hc: true,
            lp: true
        },

        {
            name: "Adaptive + Dynamic",
            hc: true,
            lc: true
        },

        {
            name: "Aggressive + Dynamic",
            lp: true,
            lc: true
        },

        {
            name: "Steady + Adaptive + Aggressive",
            hp: true,
            hc: true,
            lp: true
        },

        {
            name: "Steady + Adaptive + Dynamic",
            hp: true,
            hc: true,
            lc: true
        },

        {
            name: "Steady + Aggressive + Dynamic",
            hp: true,
            lp: true,
            lc: true
        },

        {
            name: "Adaptive + Aggressive + Dynamic",
            hc: true,
            lp: true,
            lc: true
        },

        {
            name: "All Rules",
            hp: true,
            hc: true,
            lp: true,
            lc: true
        }
    ];

    let html = `
    <h2>Reset Every Shoe</h2>

    <table>
        <tr>
            <th>Rank</th>
            <th>Rules</th>
            <th>Profit</th>
            <th>Ending Bankroll</th>
            <th>Bets</th>
            <th>Wins</th>
            <th>Losses</th>
            <th>Win Rate</th>
        </tr>
    `;

    const resetResults = [];

    tests.forEach(test => {

        resetResults.push({

            name: test.name,

            ...runSimulation(
                test,
                false
            )
        });
    });

    resetResults.sort(
        (a, b) => b.profit - a.profit
    );

    resetResults.forEach((r, index) => {

        html += `
        <tr>
            <td>${index + 1}</td>
            <td>${r.name}</td>
            <td>${r.profit}</td>
            <td>${r.endingBankroll}</td>
            <td>${r.bets}</td>
            <td>${r.wins}</td>
            <td>${r.losses}</td>
            <td>${r.winRate}%</td>
        </tr>
        `;
    });

    html += `
    </table>

    <h2>Continuous Across Shoes</h2>

    <table>
        <tr>
            <th>Rank</th>
            <th>Rules</th>
            <th>Profit</th>
            <th>Ending Bankroll</th>
            <th>Bets</th>
            <th>Wins</th>
            <th>Losses</th>
            <th>Win Rate</th>
        </tr>
    `;

    const continuousResults = [];

    tests.forEach(test => {

        continuousResults.push({

            name: test.name,

            ...runSimulation(
                test,
                true
            )
        });
    });

    continuousResults.sort(
        (a, b) => b.profit - a.profit
    );

    continuousResults.forEach((r, index) => {

        html += `
        <tr>
            <td>${index + 1}</td>
            <td>${r.name}</td>
            <td>${r.profit}</td>
            <td>${r.endingBankroll}</td>
            <td>${r.bets}</td>
            <td>${r.wins}</td>
            <td>${r.losses}</td>
            <td>${r.winRate}%</td>
        </tr>
        `;
    });

    html += "</table>";

    document.getElementById(
        "results"
    ).innerHTML = html;
}