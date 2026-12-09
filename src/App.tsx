import { useEffect, useState } from 'react'
import { question } from './types/question.ts'
import './App.css'
import VTCard from './components/VTCard.tsx'
import RandomReveal from './components/RandomReveal.tsx'
import IconMarquee from './components/IconMarquee.tsx'
import logo from './assets/logo-dark.png'
import { Liver } from './types/Liver.ts'
import livers from './data/vts.json'
import { createLink, getLiverListFromLink } from './utils/permanentlink.ts'

function App() {
	let vts = livers

	function findName(input: string) {
		setNameFinding(input)
		const result: Liver[] = vts.filter((vt) => vt.name.includes(input))
		setNameFound(result.length > 0)
	}

	function detectPF(url: string): number {
		if(url.includes("youtube.com")) {
			return 0
		} else if (url.includes("twitch.tv")) {
			return 1
		} else if (url.includes("iriam.app") || url.includes("reality.app")) {
			return 2
		}
		return 3
	}

	function createScoreMatch(choisesCount: number) {
		return (attrs: number[], input: number): number => {
			// 末尾の選択肢（こだわらない）のときは全員最高評価
			if (choisesCount === input) {
				return 0
			}

			if (attrs.includes(input)) {
				return 0
			} else {
				return -1000
			}
		}
	}

	function createScorePF(choisesCount: number) {
		return (attrs: number[], input: number): number => {
			// 末尾の選択肢（こだわらない）のときは全員最高評価
			if (choisesCount === input) {
				return 0
			}

			// PF 不一致は大幅減点とする
			if (attrs.includes(input)) {
				return 0
			} else {
				return -12000
			}
		}
	}

	function createScoreNorm(choisesCount: number) {
		return (attrs: number[], input: number): number => {
			// 末尾の選択肢（こだわらない）のときは全員最高評価
			if (choisesCount === input) {
				return 0
			}

			let diff: number = attrs[0] - input
			return (-500/(choisesCount * choisesCount)) * (diff * diff)
		}
	}

	function createScoreAdd() {
		return (attrs: number[], input: number): number => {
			// どちらでもよいときは変動なし
			if (input == 2) {
				return 0
			}
			if (attrs[0] === input && input == 0) {
				return 600
			} else {
				return -600
			}
		}
	}

	function createScoreBirth() {
		let now = Math.floor( new Date().getFullYear())
		return (attrs: number[], input: number): number => {
			// 6:どちらでもよいが選ばれたときは全員最高評価
			if (input === 6) {
				return 0
			}

			// 現在 - 登録年
			let rank: number = 0
			let period: number = now - attrs[0]
			if (period > 6) {
				rank = 5
			} else if (period > 5) {
				rank = 4
			} else if (period > 4) {
				rank = 3
			} else if (period > 3) {
				rank = 2
			} else if (period > 2) {
				rank = 1
			}
			let diff: number = rank - input
			return (-400/25) * (diff * diff)
		}
	}

	function pick(sorted: Liver[]): [Liver, Liver[]] {
		let duplicated: number = 1

		while(sorted[0].score == sorted[duplicated].score && sorted.length > duplicated+1) {
			duplicated++
		}

			let d: number = Math.floor(Math.random() * duplicated)
			let car: Liver[] = sorted.splice(d, 1)
			return [car[0], sorted]
	}

	// 結果表示
	function showResults(extra: boolean): Liver[] {
//		return vts.slice().reverse()
		// おかわりじゃないとき（新たな選択肢で来た場合）は全データを候補にいれる
		vts.sort((a, b) => b.score - a.score)

		let remain: Liver[] = [...vts]
		let answer: Liver[] = []

		let max = extra ? 12 : 5
		let i: number = 0
		while(i < max) {
			let tuple:[Liver, Liver[]] = pick(remain)
			remain = [...tuple[1]]
			answer.push(tuple[0])
			i++
		}

		setShareText(answer)
		return answer
	}


	// 導き出したおすすめVTuberを取得する
	function getAnswers(more: boolean) {
		return more ? answers : answers.slice(0, 5)
	}

	// ランダムにVTuberを選ぶ
	function randomPickVT(): Liver {
		let idx = Math.floor(Math.random() * vts.length)
		return vts[idx]
	}

	// 設題ごとに全員を採点する
	function addScoresByQuestion() {
		vts = vts.map(
			(vt) => {
				// 1問目でスコアリセット
				if (answerCount === 0) {
					vt.score = 0
				}

				// スコアリング
				let attrsSet: number[] = [0]
				if (answerCount === 19) {
					// 色データは集めていないので現時点では全員をカラフルと判定する
					attrsSet = vt.attrsSet[answerCount] || [5]
				} else if (answerCount === 20) {
					// 21問目: 配信プラットフォームは回答外なのでロジックで導出する
					attrsSet = [detectPF(vt.yt)]
				} else {
					attrsSet = vt.attrsSet[answerCount]
				}
				let calc = questions[answerCount].fun(attrsSet, choises[answerCount])
				if (answerCount === important) {
					calc = calc*80
				}
				vt.score = vt.score + calc
				return vt
			}
		)
	}
	// 設題ごとに全員を減点する(戻るボタン）
	function cancelLastScores() {
		vts = vts.map(
			(vt) => {
				// 1問目でスコアリセット
				if (answerCount === 0) {
					vt.score = 0
				}

				// スコアリング
				let attrsSet: number[] = [0]
				if (answerCount === 20) {
					// 色データは集めていないので現時点では全員をカラフルと判定する
					attrsSet = vt.attrsSet[answerCount-1] || [5]
				} else if (answerCount === 21) {
					// 21問目: 配信プラットフォームは回答外なのでロジックで導出する
					attrsSet = [detectPF(vt.yt)]
				} else {
					attrsSet = vt.attrsSet[answerCount-1]
				}

				let calc = questions[answerCount-1].fun(attrsSet, choises[answerCount-1])

				if (answerCount-1 === important) {
					calc = calc*80
				}

				vt.score = vt.score - calc
				return vt
			}
		)
	}

	/** xでシェアする際のテキストを設定 */
	function setShareText(answer: Liver[]) {
		const shareText = `そのぶいからあなたへのおすすめは「${answer[0].name}」です！\n${answer[0].yt}\n\n--\nそのぶいはVリスナーの皆さんの好みを選んでもらうことで好みに合うかもしれない VTuber をざっくりオススメするサービスです。\n\n`
		createLink(answer).then(link => {
			setShareLink('https://x.com/intent/post?text=' + encodeURIComponent(shareText + link))
		})
	}

	// 質問20題くらい作る
	const questions: question[] = [
		// 1
		{
			q: "どんな声が好き？",
			as: [
				"渋い",
				"かっこいい",
				"中性的",
				"おしとやか",
				"かわいい",
				"こだわらない",
			],
			fun: createScoreNorm(5),
		},
		// 2
		{
			q: "好きな見た目は?",
			as: [
				"女性",
				"中性的な女性",
				"無性別",
				"中性的な男性",
				"男性",
				"こだわらない",
			],
			fun: createScoreNorm(5),
		},
		// 3
		{
			q:"好きなテンションは？",
			as: [
				"クール",
				"ちょいクール",
				"まちまち",
				"元気",
				"うるさい",
				"こだわらない",
			],
			fun: createScoreNorm(5),
		},
		// 4
		{
			q:"好きなコメント欄の雰囲気は?",
			as: [
				"こじんまり",
				"のんびり",
				"にぎやか",
				"ガヤガヤ",
				"こだわらない",
			],
			fun: createScoreNorm(4)
		},
		// 5
		{
			q: "いつ頃デビュー?",
			as: [
				"今年！",
				"去年",
				"一昨年",
				"もっと前",
				"もっともっと前",
				"もっともーっと前",
				"こだわらない",
			],
			fun: createScoreBirth(),
		},
		// 6
		{
			q:"チャンネル規模は？",
			as: [
				"駆け出し",
				"小さめ",
				"そこそこ",
				"大きめ",
				"大手",
				"こだわらない",
			],
			fun: createScoreNorm(5),
		},
		// 7
		{
			q:"見たいコンテンツは?",
			as: [
				"歌",       // 0
				"お絵かき", // 1
				"ゲーム",   // 2 
				"雑談",     // 3
				"TRPG",     // 4
				"ホラー",   // 5
				"ASMR",     // 6
				"企画",     // 7
				"学術",     // 8
				"同時視聴", // 9
				"その他",   // 10
				"こだわらない", // 11
			],
			fun: createScoreMatch(11),
		},
		// 8
		{
			q:"トークとリアクションどっちが大事?",
			as: [
				"トーク",
				"リアクション",
				"どちらでもない",
			],
			fun: createScoreNorm(2),
		},
		// 9
		{
			q:"ケモ耳は好き?",
			as: [
				"すき",
				"にがて",
				"どちらでもない",
			],
			fun: createScoreAdd(),
		},
		// 10
		{
			q:"オッドアイは好き?",
			as: [
				"すき",
				"にがて",
				"どちらでもない",
			],
			fun: createScoreAdd(),
		},
		// 11
		{
			q:"眼鏡は好き?",
			as: [
				"すき",
				"にがて",
				"どちらでもない",
			],
			fun: createScoreAdd(),
		},
		// 12
		{
			q:"和服は好き?",
			as: [
				"すき",
				"にがて",
				"どちらでもない",
			],
			fun: createScoreAdd(),
		},
		// 13
		{
			q:"ロリ・ショタは好き?",
			as: [
				"すき",
				"にがて",
				"どちらでもない",
			],
			fun: createScoreAdd(),
		},
		// 14
		{
			q:"人外は好き?",
			as: [
				"すき",
				"にがて",
				"どちらでもない",
			],
			fun: createScoreAdd(),
		},
		// 15
		{
			q:"メカは好き?",
			as: [
				"すき",
				"にがて",
				"どちらでもない",
			],
			fun: createScoreAdd(),
		},
		// 16
		{
			q:"方言は好き?",
			as: [
				"すき",
				"にがて",
				"どちらでもない",
			],
			fun: createScoreAdd(),
		},
		// 17
		{
			q:"下ネタは好き?",
			as: [
				"すき",
				"にがて",
				"どちらでもない",
			],
			fun: createScoreAdd(),
		},
		// 18
		{
			q:"目隠れは好き?",
			as: [
				"すき",
				"にがて",
				"どちらでもない",
			],
			fun: createScoreAdd(),
		},
		// 19
		{
			q:"お酒飲む人は好き?",
			as: [
				"すき",
				"にがて",
				"どちらでもない",
			],
			fun: createScoreAdd(),
		},
		// 20
		{
			q: "好きな色は?",
			as: [
				"赤系",
				"青系",
				"緑系",
				"白系",
				"黒系",
				"カラフル",
				"黄色系",
				"紫系",
				"こだわらない",
			],
			fun: createScoreMatch(8),
		},
		// 21 
		{
			q: "よく見る配信サイトは?",
			as: [
				"YouTube",
				"Twitch",
				"IRIAM/REALITY",
				"その他",
				"こだわらない",
			],
			fun: createScorePF(3),
		}

	]

	const [shareLink, setShareLink] = useState('')
	const [answers, setAnswers] = useState<Liver[]>([])
	// パーマリンクから直接結果を表示した場合の制御用
	const [isDirectResult, setIsDirectResult] = useState(false)

	const [more, setMore] = useState(false)
	const [important, setImportant] = useState(-1)
	const [choises, setChoises] = useState([
		0,0,0,0,0,
		0,0,0,0,0,
		0,0,0,0,0,
		0,0,0,0,0,
		0,
	])

	const [answerCount, setAnswerCount] = useState(-1)
	const [nameFound, setNameFound] = useState(true)
	const [nameFinding, setNameFinding] = useState("")

	// 選択肢記憶
	function handleChoise(a: number): void {
		let nextChoises = choises
		nextChoises[answerCount] = a
		setChoises(nextChoises)

		// 全VT のスコアを更新
		addScoresByQuestion()

		setAnswerCount(answerCount + 1)

		// 結果を保存しておく
		if (answerCount + 1 === questions.length) {
			setAnswers(showResults(true))
		}
	}

	function handleBack(): void {
		// 全VT のスコアを更新
		cancelLastScores()

		setAnswerCount(answerCount-1)

		let nextChoises = choises
		nextChoises[answerCount] = 0
		setChoises(nextChoises)

	}

	// はじめに戻る
	function reset() {
		setChoises([
			0,0,0,0,0,
			0,0,0,0,0,
			0,0,0,0,0,
			0,0,0,0,0,
			0,
		])
		setMore(false)
		setAnswerCount(-1)
		setImportant(-1)
		setIsDirectResult(false)
		// URLをキレイにする
		history.replaceState(null, '', '.')
	}

	// パーマリンクから遷移した場合の処理
	useEffect(() => {
		if (location.search) {
			// パーマリンクからぶいのリストを復元する
			getLiverListFromLink()
				.then((livers) => {
					if (livers && livers.length > 0) {
						setShareText(livers)
						setAnswers(livers)
						setMore(false)
						setAnswerCount(questions.length)
						setIsDirectResult(true)
					} else {
						// リンク不正 -> はじめに戻す
						reset()
					}
				})
		}
	}, [location.search])

	/** 選択肢の数（「こだわらない」系を除く）に応じて並べ方を決める */
	function choiceLayout(count: number): string {
		if (count <= 3) return "is-row"
		if (count <= 7) return "is-list"
		return "is-grid"
	}

	const inQuiz = answerCount >= 0 && answerCount < questions.length
	const isResult = answerCount === questions.length

	return (
		<>
		<header className="app-header">
			<a href="/sonorv/" className="app-logo" aria-label="そのぶい トップへ">
				<img src={logo} alt="そのぶい / SONOV" />
			</a>
		</header>

		<main className="stack">

		{ answerCount == -1 &&
			<section className="panel stack fade-in">
				<p className="hero-lead">
					そのぶいはVリスナーの皆さんの好みを選んでもらうことで<br />
					好みに合うかもしれない <span className="hl-cyan">VTuber</span> をざっくりオススメするサービスです。
				</p>

				<div className="stat">
					<span className="stat-num hl-coral">{ vts.length }</span>
					<span className="stat-label">人の <span className="hl-cyan">VTuber</span> が登録されています</span>
				</div>

				<IconMarquee livers={vts} />

				<div className="row">
					<button className="btn btn-primary btn-lg" onClick={() => {
						setAnswerCount(0)
					}}>はじめる</button>
					<button className="btn btn-accent btn-lg" onClick={() => {
						setAnswerCount(-100)
					}}>
						<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
							<rect x="3" y="3" width="18" height="18" rx="4" />
							<circle cx="8.5" cy="8.5" r="1.2" fill="currentColor" />
							<circle cx="15.5" cy="15.5" r="1.2" fill="currentColor" />
							<circle cx="12" cy="12" r="1.2" fill="currentColor" />
						</svg>
						運に任せるぜ！
					</button>
				</div>

				<div className="stack" style={{ gap: 8 }}>
					<div className="search">
						<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
							<circle cx="11" cy="11" r="7" />
							<path d="M20 20l-3.5-3.5" />
						</svg>
						<input
							placeholder="登録済みの名前を調べる"
							type="text"
							aria-label="登録済みの名前を調べる"
							value={nameFinding}
							onChange={(event) => {
								findName(event.target.value)
							}}
						/>
					</div>
					<div aria-live="polite">
						{ nameFound && nameFinding !== "" && <span className="chip chip-ok">いるかも</span> }
						{ !nameFound && <span className="chip chip-ng">いないかも</span> }
					</div>
				</div>

				<div>
					<p className="note">※なるべく希望に合う人を探すけどピッタリの人が出るとは限りません！！全部ぴったりで見つけたいなら普通の検索でいいですからね！</p>
					<p className="note">※VTuberデータの追加はご本人様から<a href="https://x.com/@miyanoyami83" target="_blank">宮乃やみ</a>までご連絡ください。</p>
				</div>
			</section>
		}

		{ inQuiz &&
			<div className="progress" aria-label={`${answerCount + 1} / ${questions.length} 問目`}>
				<div className="progress-meta">
					<span>質問 <b>{answerCount + 1}</b> / {questions.length}</span>
					<span>のこり {questions.length - answerCount - 1} 問</span>
				</div>
				<div className="progress-bar" aria-hidden="true">
					{ questions.map((_, i) => (
						<span key={i} className={
							"progress-seg" +
							(i === important ? " is-important" : i < answerCount ? " is-done" : i === answerCount ? " is-current" : "")
						} />
					)) }
				</div>
			</div>
		}

		{
			questions.map(
				(question, i) => {
					if (answerCount == i) {
						return (
							<section key={i} className="panel question-card fade-in">
								<span className="question-no">Q.{String(i+1).padStart(2, "0")}</span>
								<p className="question-text">{question.q}</p>
								<div className={"choices " + choiceLayout(question.as.length - 1)}>
								{
									question.as.map(
										(a, j) => (
											<button
												key={"sub-" + j}
												className={"choice" + (j === question.as.length - 1 ? " is-neutral" : "")}
												style={{ animationDelay: `${j * 30}ms` }}
												onClick={() => {
													handleChoise(j)
												}}
											>{a}</button>
										)
									)
								}
								</div>
							</section>
						)
					}
				}
			)
		}

		{ inQuiz && important < 0 &&
			<button className="btn btn-ghost btn-sm important-toggle" onClick={() => {
				setImportant(answerCount)
			}}><span className="star">★</span>この質問が一番大事なときに押すボタン</button>
		}
		{ inQuiz && important >= 0 &&
			<span className="chip important-badge">★ {important + 1}問目を一番大事にしています</span>
		}

		{ isResult &&
			<section className="stack fade-in">
				<div>
					<p className="note">あなたへの</p>
					<h2 className="section-title">おすすめのVTuberは......</h2>
					<p className="note">※タップするとチャンネルが開きます</p>
				</div>

				<div className="vt-list">
					{ getAnswers(more).map((vtuber, i) =>
						<VTCard
							vtuber={vtuber}
							key={vtuber.name}
							rank={i + 1}
							featured={i === 0}
							delay={i === 0 ? 0 : 120 + (i % 5) * 60}
						/>
					) }
				</div>

				<div className="row">
					{ !more && answers.length > 5 &&
						<button className="btn btn-primary" onClick={() => setMore(true)}>おかわりする</button>
					}
					<a href={shareLink} target='_blank' className="btn btn-x">
						<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
							<path d="M18.24 2.25h3.31l-7.23 8.26 8.5 11.24h-6.66l-5.21-6.82-5.97 6.82H1.68l7.73-8.84L1.25 2.25h6.83l4.71 6.23 5.45-6.23Zm-1.16 17.52h1.83L7.08 4.13H5.12l11.96 15.64Z" />
						</svg>
						でシェア
					</a>
				</div>
			</section>
		}

		{ answerCount === -100 &&
			<section className="stack fade-in">
				<div>
					<h2 className="section-title">ランダムに選ばれたVTuberは......</h2>
					<p className="note">※タップするとチャンネルが開きます</p>
				</div>
				<RandomReveal pick={randomPickVT} pool={vts} />
			</section>
		}

		{ (answerCount > 0 || answerCount === -100) &&
			<div className="row actions">
				{ answerCount > 0 && !isDirectResult &&
					<button className="btn btn-ghost btn-sm" onClick={() => {
						setMore(false)
						handleBack()
					}}>
						<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>
						前の質問に戻る
					</button>
				}
				<button className="btn btn-ghost btn-sm" onClick={() => {
					reset()
				}}>
					<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7" /><path d="M3 4v5h5" /></svg>
					最初にもどる
				</button>
			</div>
		}

		</main>
		</>
	)
}

export default App
