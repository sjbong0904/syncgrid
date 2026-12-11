import type { Dictionary } from "@/i18n/dictionaries/en";

export const ja: Dictionary = {
  meta: {
    home: {
      title: "YouTubeの複数動画を同時再生・同期再生｜SyncGrid",
      description:
        "YouTubeやTwitchの複数動画を1画面に並べて、同じ瞬間に同期再生。Twitchの同時視聴にも対応し、マルチビューの画面はリンクひとつで共有できます。インストール・登録不要で無料です。",
    },
    guides: {
      title: "ガイド | SyncGrid",
      description:
        "YouTubeやTwitchの複数動画を同時に再生し、同じ瞬間に揃えて並べて比較する方法を紹介します。",
    },
    guide: {
      title: "{title} | SyncGrid",
    },
  },
  home: {
    eyebrow: "YouTube / Twitch / 最大{n}本",
    h1: "複数の動画を同期して同時再生",
    lead: "YouTubeとTwitchの動画を並べ、同じ瞬間に揃えて、1本のタイムラインでまとめて操作できます。",
    statement: "一度揃えれば、すべての画面が同じ瞬間を再生",
    features: [
      {
        title: "同じ瞬間に同期",
        body: "1本のマスタータイムラインが、すべての動画を動かします。一度位置を合わせれば、再生・一時停止・シークをまとめて行えます。",
      },
      {
        title: "自由な配置",
        body: "テンプレートから始めて、LayoutでFreeを選ぶと移動やサイズ変更、ダブルクリックで最大化ができます。テンプレートを選ぶと、また整列します。",
      },
      {
        title: "YouTubeとTwitchを一緒に",
        body: "YouTubeの動画、TwitchのVOD、Twitchのライブ配信を、同じ画面に混ぜて表示できます。",
      },
      {
        title: "リンクで共有",
        body: "アドレスバーには、動画・オフセット・レイアウト・再生位置が常に入っています。コピーして、そのまま送れます。",
      },
    ],
    howItWorks: "使い方",
    steps: [
      {
        title: "リンクを貼る",
        body: "YouTubeまたはTwitchのURLを、12本まで追加できます。リンク内のタイムスタンプ（?t=90 など）は、開始位置として使われます。",
      },
      {
        title: "位置を合わせる",
        body: "各動画を同じ瞬間までシークするか、角のボタンで少しずつ動かします。差が大きいときは、1:02:03 のようにオフセットを入力できます。",
      },
      {
        title: "まとめて再生",
        body: "再生を押すか、Space を押します。再生中にずれても、SyncGridが位置を戻します。",
      },
    ],
    shortcuts: {
      playPause: "再生 / 一時停止",
      seek: "5秒シーク",
      fullscreen: "全画面",
    },
    useCasesHeading: "こんなときに",
    useCases: [
      "同じイベントを、複数のカメラや配信で見る",
      "配信者ごとにチャンネルが分かれたコラボ配信",
      "カバー、演奏、テイクを並べて比べる",
      "本編の横に、リアクションや実況を置く",
      "講義、講演、チュートリアルを並べる",
      "スポーツ、レース、スピードランを、別の中継で見る",
    ],
    guidesHeading: "ガイド",
    readGuide: "読む →",
    faqHeading: "よくある質問",
    faq: [
      {
        q: "無料で使えますか？",
        a: "はい。インストールも、アカウントの作成も不要です。",
      },
      {
        q: "SyncGridは動画をダウンロード・転載しますか？",
        a: "いいえ。すべての動画は、公式のYouTubeまたはTwitchの埋め込みプレーヤーで、各プラットフォームから直接再生されます。",
      },
      {
        q: "同期はどのように動きますか？",
        a: "各動画には、共通のマスタータイムラインからのオフセットが保存されます。再生やシークをすると、すべてのプレーヤーがマスター時刻にそのオフセットを足した位置へ移動し、再生中の小さなずれも補正されます。",
      },
      {
        q: "開始が何時間も離れた動画も同期できますか？",
        a: "はい。動画のオフセットをクリックし、1:02:03 や -45:00 のように差を入力できます。オフセットは48時間まで使えます。",
      },
      {
        q: "Twitchのライブ配信も同期できますか？",
        a: "ライブ配信はシークできないため、ほかの動画と一緒に再生・一時停止はできますが、時刻は揃いません。YouTubeの動画とTwitchのVODは、完全に同期されます。",
      },
      {
        q: "動画が読み込まれないのはなぜですか？",
        a: "埋め込みをオフにしている投稿者や、年齢制限・地域制限のある動画があります。それらは、元のサイトでしか視聴できません。",
      },
      {
        q: "セッションは保存されますか？",
        a: "はい。ブラウザに保存されます。ビューアを開き直しても、動画・オフセット・レイアウトは残っています。",
      },
    ],
    ctaHeading: "動画2本から、すぐに始められます",
    ctaBody: "インストールも登録も不要。リンクを貼るだけです。",
    ctaLink: "↑ リンクを貼る",
  },
  guidesIndex: {
    h1: "ガイド",
    lead: "動画を同期して見たり比べたりするための、短い使い方です。",
    minRead: "{n}分で読めます",
  },
  guide: {
    back: "← ガイド一覧",
    updated: "{date}更新",
    minRead: "{n}分で読めます",
    tip: "ヒント：",
    tryItNow: "今すぐ試す",
    guidance: "リンクを貼れば始められます。無料で、アカウントは不要です。",
    startWatching: "視聴を始める",
    moreGuides: "ほかのガイド",
  },
  landing: {
    placeholder:
      "YouTube / Twitch の URL を1行に1つ貼り付け\nhttps://www.youtube.com/watch?v=…\nhttps://www.twitch.tv/videos/…",
    ariaLabel: "動画のURL",
    submit: "ビューアを開く",
    empty: "YouTubeまたはTwitchのURLが見つかりません。",
    limit: "最大{n}件、1行に1つ",
    hintFilled: "URLを貼るとすぐに同期再生",
    hintEmpty: "空のままなら空のビューアで開始",
    continueOne: "前回のセッションを再開（動画{n}本）",
    continueMany: "前回のセッションを再開（動画{n}本）",
    newSessionTitle: "新しいセッションを開始しますか？",
    deleteOne: "保存済みの動画{n}本と同期オフセットが削除されます。",
    deleteMany: "保存済みの動画{n}本と同期オフセットが削除されます。",
    cancel: "キャンセル",
    deleteAndOpen: "削除して新しいセッションを開く",
  },
  hero: {
    tiles: ["試合", "同時視聴", "別アングル", "スタッツ中継"],
    layout: "Layout",
  },
  nav: {
    guides: "ガイド",
    openViewer: "ビューアを開く",
    privacy: "プライバシー",
    notAffiliated:
      "YouTube・Twitchとは関係のないサービスです。動画は公式の埋め込みプレーヤーで再生されます。",
    languages: "言語",
  },
};
