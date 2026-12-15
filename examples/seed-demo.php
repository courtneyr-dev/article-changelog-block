<?php
/**
 * Seeds representative demo posts for Trail Edits – Article Changelog.
 *
 * Designed to run inside WordPress Playground blueprints or WP-CLI `eval-file`.
 *
 * @package ArticleChangelogBlock
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

if ( ! function_exists( 'aclb_seed_demo_posts' ) ) {
	/**
	 * Creates or updates demo posts covering standard, collapsed, RTL, and Schema.org modes.
	 *
	 * @return array<string, int> Map of post slug to created or updated post ID.
	 */
	function aclb_seed_demo_posts(): array {
		$encode_attrs = static function ( array $attrs ): string {
			if ( function_exists( 'serialize_block_attributes' ) ) {
				return serialize_block_attributes( $attrs );
			}

			return (string) wp_json_encode( $attrs, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES );
		};

		$demo_entries = [
			[
				'id'            => 'acl-demo-entry-1',
				'isoDate'       => '2026-03-14',
				'displayDate'   => 'March 14, 2026',
				'kind'          => 'correction',
				'summary'       => 'Corrected the sample size from 140 to 142 participants after reviewing the <a href="#data-sources">archived CSV export</a>.',
				'sectionLabel'  => 'Data sources',
				'sectionAnchor' => 'data-sources',
			],
			[
				'id'            => 'acl-demo-entry-2',
				'isoDate'       => '2026-03-08',
				'displayDate'   => 'March 8, 2026',
				'kind'          => 'clarification',
				'summary'       => 'Clarified how median latency is weighted across regional test runs.',
				'sectionLabel'  => 'Methodology',
				'sectionAnchor' => 'methodology',
			],
			[
				'id'            => 'acl-demo-entry-3',
				'isoDate'       => '2026-03-01',
				'displayDate'   => 'March 1, 2026',
				'kind'          => 'addition',
				'summary'       => 'Added replication scripts and baseline timing tables.',
				'sectionLabel'  => '',
				'sectionAnchor' => '',
			],
		];

		$collapsed_entries = [
			[
				'id'            => 'acl-col-1',
				'isoDate'       => '2026-04-10',
				'displayDate'   => 'April 10, 2026',
				'kind'          => 'update',
				'summary'       => 'Updated benchmark figures for WordPress 7.2.',
				'sectionLabel'  => 'Benchmarks',
				'sectionAnchor' => 'benchmarks',
			],
			[
				'id'            => 'acl-col-2',
				'isoDate'       => '2026-04-04',
				'displayDate'   => 'April 4, 2026',
				'kind'          => 'correction',
				'summary'       => 'Fixed a typo in the PHP minimum version table.',
				'sectionLabel'  => '',
				'sectionAnchor' => '',
			],
			[
				'id'            => 'acl-col-3',
				'isoDate'       => '2026-03-27',
				'displayDate'   => 'March 27, 2026',
				'kind'          => 'clarification',
				'summary'       => 'Explained why cached responses were excluded from cold-start timings.',
				'sectionLabel'  => '',
				'sectionAnchor' => '',
			],
			[
				'id'            => 'acl-col-4',
				'isoDate'       => '2026-03-19',
				'displayDate'   => 'March 19, 2026',
				'kind'          => 'addition',
				'summary'       => 'Added links to upstream test fixtures.',
				'sectionLabel'  => '',
				'sectionAnchor' => '',
			],
			[
				'id'            => 'acl-col-5',
				'isoDate'       => '2026-03-11',
				'displayDate'   => 'March 11, 2026',
				'kind'          => 'update',
				'summary'       => 'Initial editorial audit completed after publication.',
				'sectionLabel'  => '',
				'sectionAnchor' => '',
			],
		];

		$rtl_entries = [
			[
				'id'            => 'acl-rtl-1',
				'isoDate'       => '2026-03-15',
				'displayDate'   => 'March 15, 2026',
				'kind'          => 'correction',
				'summary'       => 'تصحيح الرقم الإجمالي للعينات المذكورة في قسم المنهجية.',
				'sectionLabel'  => 'المنهجية',
				'sectionAnchor' => 'rtl-methodology',
			],
			[
				'id'            => 'acl-rtl-2',
				'isoDate'       => '2026-03-09',
				'displayDate'   => 'March 9, 2026',
				'kind'          => 'update',
				'summary'       => 'تحديث الروابط المرجعية الخاصة بمصادر البيانات.',
				'sectionLabel'  => '',
				'sectionAnchor' => '',
			],
		];

		$schema_entries = [
			[
				'id'            => 'acl-ld-1',
				'isoDate'       => '2026-03-20',
				'displayDate'   => 'March 20, 2026',
				'kind'          => 'correction',
				'summary'       => 'Corrected the quarterly emissions baseline from 4.2 to 4.5 metric tons.',
				'sectionLabel'  => 'Methodology',
				'sectionAnchor' => 'schema-methodology',
			],
			[
				'id'            => 'acl-ld-2',
				'isoDate'       => '2026-03-12',
				'displayDate'   => 'March 12, 2026',
				'kind'          => 'clarification',
				'summary'       => 'Clarified regional grid factors used in the 2026 estimate.',
				'sectionLabel'  => '',
				'sectionAnchor' => '',
			],
		];

		$posts = [
			'changelog-demo'           => [
				'post_title'   => 'Article Changelog Demo',
				'post_content' => '<!-- wp:heading {"level":2} --><h2 class="wp-block-heading" id="methodology">Methodology</h2><!-- /wp:heading -->'
					. '<!-- wp:paragraph --><p>This sample article tracks post-publication updates, corrections, and clarifications with direct same-page section anchors.</p><!-- /wp:paragraph -->'
					. '<!-- wp:heading {"level":2} --><h2 class="wp-block-heading" id="data-sources">Data sources</h2><!-- /wp:heading -->'
					. '<!-- wp:paragraph --><p>All revisions below remain readable static HTML even if the plugin is deactivated.</p><!-- /wp:paragraph -->'
					. '<!-- wp:article-changelog-block/ledger ' . $encode_attrs(
						[
							'instanceId'     => 'acl-demo-1',
							'hasInitialized' => true,
							'entries'        => $demo_entries,
						]
					) . ' -->'
					. '<section class="wp-block-article-changelog-block-ledger" aria-labelledby="acl-heading-acl-demo-1"><h2 id="acl-heading-acl-demo-1" class="acl-heading">Article changelog</h2>'
					. '<ol class="acl-list">'
					. '<li class="acl-entry acl-entry--correction"><div class="acl-meta"><time class="dt-updated acl-date" datetime="2026-03-14">March 14, 2026</time> <span class="acl-meta-sep" aria-hidden="true">· </span><span class="acl-kind">Correction</span> <span class="acl-meta-sep" aria-hidden="true">· </span><a class="acl-section-link" href="#data-sources">Data sources</a></div><div class="p-summary acl-summary">Corrected the sample size from 140 to 142 participants after reviewing the <a href="#data-sources">archived CSV export</a>.</div></li>'
					. '<li class="acl-entry acl-entry--clarification"><div class="acl-meta"><time class="dt-updated acl-date" datetime="2026-03-08">March 8, 2026</time> <span class="acl-meta-sep" aria-hidden="true">· </span><span class="acl-kind">Clarification</span> <span class="acl-meta-sep" aria-hidden="true">· </span><a class="acl-section-link" href="#methodology">Methodology</a></div><div class="p-summary acl-summary">Clarified how median latency is weighted across regional test runs.</div></li>'
					. '<li class="acl-entry acl-entry--addition"><div class="acl-meta"><time class="dt-updated acl-date" datetime="2026-03-01">March 1, 2026</time> <span class="acl-meta-sep" aria-hidden="true">· </span><span class="acl-kind">Addition</span></div><div class="p-summary acl-summary">Added replication scripts and baseline timing tables.</div></li>'
					. '</ol></section><!-- /wp:article-changelog-block/ledger -->',
			],
			'changelog-collapsed-demo' => [
				'post_title'   => 'Article Changelog Collapsed Demo',
				'post_content' => '<!-- wp:heading {"level":2} --><h2 class="wp-block-heading" id="benchmarks">Benchmarks</h2><!-- /wp:heading -->'
					. '<!-- wp:paragraph --><p>This article shows two recent entries and collapses older items inside a native disclosure element.</p><!-- /wp:paragraph -->'
					. '<!-- wp:article-changelog-block/ledger ' . $encode_attrs(
						[
							'instanceId'     => 'acl-collapsed-1',
							'hasInitialized' => true,
							'collapseAfter'  => 2,
							'entries'        => $collapsed_entries,
						]
					) . ' -->'
					. '<section class="wp-block-article-changelog-block-ledger" aria-labelledby="acl-heading-acl-collapsed-1"><h2 id="acl-heading-acl-collapsed-1" class="acl-heading">Article changelog</h2>'
					. '<ol class="acl-list">'
					. '<li class="acl-entry acl-entry--update"><div class="acl-meta"><time class="dt-updated acl-date" datetime="2026-04-10">April 10, 2026</time> <span class="acl-meta-sep" aria-hidden="true">· </span><span class="acl-kind">Update</span> <span class="acl-meta-sep" aria-hidden="true">· </span><a class="acl-section-link" href="#benchmarks">Benchmarks</a></div><div class="p-summary acl-summary">Updated benchmark figures for WordPress 7.2.</div></li>'
					. '<li class="acl-entry acl-entry--correction"><div class="acl-meta"><time class="dt-updated acl-date" datetime="2026-04-04">April 4, 2026</time> <span class="acl-meta-sep" aria-hidden="true">· </span><span class="acl-kind">Correction</span></div><div class="p-summary acl-summary">Fixed a typo in the PHP minimum version table.</div></li>'
					. '</ol>'
					. '<details class="acl-more"><summary class="acl-more-summary">Show 3 older entries</summary><ol class="acl-list acl-list--collapsed" start="3">'
					. '<li class="acl-entry acl-entry--clarification"><div class="acl-meta"><time class="dt-updated acl-date" datetime="2026-03-27">March 27, 2026</time> <span class="acl-meta-sep" aria-hidden="true">· </span><span class="acl-kind">Clarification</span></div><div class="p-summary acl-summary">Explained why cached responses were excluded from cold-start timings.</div></li>'
					. '<li class="acl-entry acl-entry--addition"><div class="acl-meta"><time class="dt-updated acl-date" datetime="2026-03-19">March 19, 2026</time> <span class="acl-meta-sep" aria-hidden="true">· </span><span class="acl-kind">Addition</span></div><div class="p-summary acl-summary">Added links to upstream test fixtures.</div></li>'
					. '<li class="acl-entry acl-entry--update"><div class="acl-meta"><time class="dt-updated acl-date" datetime="2026-03-11">March 11, 2026</time> <span class="acl-meta-sep" aria-hidden="true">· </span><span class="acl-kind">Update</span></div><div class="p-summary acl-summary">Initial editorial audit completed after publication.</div></li>'
					. '</ol></details></section><!-- /wp:article-changelog-block/ledger -->',
			],
			'changelog-rtl-demo'       => [
				'post_title'   => 'تجربة سجل تحديثات المقال',
				'post_content' => '<!-- wp:heading {"level":2} --><h2 class="wp-block-heading" id="rtl-methodology">المنهجية</h2><!-- /wp:heading -->'
					. '<!-- wp:paragraph --><p>يعرض هذا المثال سجل التعديلات والتصحيحات بخصائص منطقية تدعم العرض من اليمين إلى اليسار.</p><!-- /wp:paragraph -->'
					. '<!-- wp:article-changelog-block/ledger ' . $encode_attrs(
						[
							'instanceId'     => 'acl-rtl-1',
							'hasInitialized' => true,
							'heading'        => 'سجل تحديثات المقال',
							'entries'        => $rtl_entries,
						]
					) . ' -->'
					. '<section class="wp-block-article-changelog-block-ledger" aria-labelledby="acl-heading-acl-rtl-1"><h2 id="acl-heading-acl-rtl-1" class="acl-heading">سجل تحديثات المقال</h2>'
					. '<ol class="acl-list">'
					. '<li class="acl-entry acl-entry--correction"><div class="acl-meta"><time class="dt-updated acl-date" datetime="2026-03-15">March 15, 2026</time> <span class="acl-meta-sep" aria-hidden="true">· </span><span class="acl-kind">Correction</span> <span class="acl-meta-sep" aria-hidden="true">· </span><a class="acl-section-link" href="#rtl-methodology">المنهجية</a></div><div class="p-summary acl-summary">تصحيح الرقم الإجمالي للعينات المذكورة في قسم المنهجية.</div></li>'
					. '<li class="acl-entry acl-entry--update"><div class="acl-meta"><time class="dt-updated acl-date" datetime="2026-03-09">March 9, 2026</time> <span class="acl-meta-sep" aria-hidden="true">· </span><span class="acl-kind">Update</span></div><div class="p-summary acl-summary">تحديث الروابط المرجعية الخاصة بمصادر البيانات.</div></li>'
					. '</ol></section><!-- /wp:article-changelog-block/ledger -->',
			],
			'changelog-schema-demo'    => [
				'post_title'   => 'Article Changelog Schema Demo',
				'post_content' => '<!-- wp:heading {"level":2} --><h2 class="wp-block-heading" id="schema-methodology">Methodology</h2><!-- /wp:heading -->'
					. '<!-- wp:paragraph --><p>This article opts into Schema.org structured revision output on singular views.</p><!-- /wp:paragraph -->'
					. '<!-- wp:article-changelog-block/ledger ' . $encode_attrs(
						[
							'instanceId'     => 'acl-ld-demo-1',
							'hasInitialized' => true,
							'emitSchema'     => true,
							'entries'        => $schema_entries,
						]
					) . ' -->'
					. '<section class="wp-block-article-changelog-block-ledger" aria-labelledby="acl-heading-acl-ld-demo-1"><h2 id="acl-heading-acl-ld-demo-1" class="acl-heading">Article changelog</h2>'
					. '<ol class="acl-list">'
					. '<li class="acl-entry acl-entry--correction"><div class="acl-meta"><time class="dt-updated acl-date" datetime="2026-03-20">March 20, 2026</time> <span class="acl-meta-sep" aria-hidden="true">· </span><span class="acl-kind">Correction</span> <span class="acl-meta-sep" aria-hidden="true">· </span><a class="acl-section-link" href="#schema-methodology">Methodology</a></div><div class="p-summary acl-summary">Corrected the quarterly emissions baseline from 4.2 to 4.5 metric tons.</div></li>'
					. '<li class="acl-entry acl-entry--clarification"><div class="acl-meta"><time class="dt-updated acl-date" datetime="2026-03-12">March 12, 2026</time> <span class="acl-meta-sep" aria-hidden="true">· </span><span class="acl-kind">Clarification</span></div><div class="p-summary acl-summary">Clarified regional grid factors used in the 2026 estimate.</div></li>'
					. '</ol></section><!-- /wp:article-changelog-block/ledger -->',
			],
		];

		$ids = [];
		foreach ( $posts as $slug => $data ) {
			$existing = get_page_by_path( $slug, OBJECT, 'post' );
			$postarr  = [
				'post_type'    => 'post',
				'post_status'  => 'publish',
				'post_name'    => $slug,
				'post_title'   => wp_slash( $data['post_title'] ),
				'post_content' => wp_slash( $data['post_content'] ),
			];

			if ( $existing instanceof WP_Post ) {
				$postarr['ID'] = $existing->ID;
				$post_id       = wp_update_post( $postarr );
			} else {
				$post_id = wp_insert_post( $postarr );
			}

			if ( is_int( $post_id ) && $post_id > 0 ) {
				$ids[ $slug ] = $post_id;
			}
		}

		global $wp_rewrite;
		if ( $wp_rewrite instanceof WP_Rewrite && '/%postname%/' !== get_option( 'permalink_structure' ) ) {
			$wp_rewrite->set_permalink_structure( '/%postname%/' );
			$wp_rewrite->flush_rules();
		}

		return $ids;
	}
}
